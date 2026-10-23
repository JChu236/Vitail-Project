import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const math = await read('../src/services/walkMath.js');
const distance = (await read('../src/services/rewardDistance.js')).replace("'./walkMath'", JSON.stringify(toUrl(math)));
const source = (await read('../src/services/cafes.js')).replace("'./rewardDistance'", JSON.stringify(toUrl(distance)));
const {
  DISTANCE_MAX_KM,
  NO_VENUE_FILTERS,
  cafesByDistance,
  cafesFromMap,
  directionsUrl,
  filterVenues,
  formatTime,
  normalizeCafe,
  openStatus,
  venueFiltersActive,
  walkingTime,
  weekHours,
} = await import(toUrl(source));
const bundled = JSON.parse(await read('../src/data/cafes.json'));
const { pageOf } = await import(toUrl(await read('../src/services/paging.js')));

const weekdays = { open: '07:00', close: '16:00' };
const hours = {
  mon: weekdays,
  tue: weekdays,
  wed: weekdays,
  thu: weekdays,
  fri: weekdays,
  sat: { open: '08:00', close: '14:00' },
  sun: null,
};
// 22 Oct 2026 is a Thursday.
const at = (day, hh, mm = 0) => new Date(2026, 9, day, hh, mm);

test('the venue list shows 10 at a time, closest first; Show further / Show closer', () => {
  const sorted = cafesByDistance(
    cafesFromMap(bundled.cafes),
    { coords: { latitude: -37.7983, longitude: 144.961, accuracy: 10 } },
    at(22, 13),
  );
  let page = pageOf(sorted, 0);
  assert.equal(page.items.length, 10);
  assert.equal(page.prevStart, null);
  page = pageOf(sorted, page.nextStart);
  // 16 venues: the second page is the last 10 (7–16), so it's still a full page.
  assert.deepEqual([page.start, page.items.length, page.nextStart], [6, 10, null]);
  assert.equal(pageOf(sorted, page.prevStart).start, 0);
});

test('open venues come first, each group nearest first from where the user is', () => {
  const cafes = cafesFromMap(bundled.cafes);
  const fix = { coords: { latitude: -37.7983, longitude: 144.961, accuracy: 10 } };
  const nearestFirst = (group) => group.every((c, i) => i === 0 || group[i - 1].proximity.meters <= c.proximity.meters);
  for (const when of [at(22, 9), at(22, 13), at(25, 10), at(26, 20)]) {
    const sorted = cafesByDistance(cafes, fix, when);
    const firstClosed = sorted.findIndex((c) => !c.status.open);
    const open = firstClosed < 0 ? sorted : sorted.slice(0, firstClosed);
    const closed = firstClosed < 0 ? [] : sorted.slice(firstClosed);
    assert.ok(
      closed.every((c) => c.status.open === false),
      when.toString(),
    );
    assert.ok(nearestFirst(open) && nearestFirst(closed), when.toString());
  }
  // Thursday 9 am: Cafe1 (nearest) is open and first; restaurants haven't opened yet.
  const thursday = cafesByDistance(cafes, fix, at(22, 9));
  assert.equal(thursday[0].id, 'paws-and-brew');
  assert.equal(thursday[0].proximity.near, true);
  assert.ok(thursday.filter((c) => c.type === 'restaurant').every((c) => !c.status.open));
  // Sunday 10 am: the ones closed on Sundays go last.
  const sunday = cafesByDistance(cafes, fix, at(25, 10));
  const closedSunday = cafes
    .filter((c) => !c.hours.sun || c.hours.sun.open > '10:00')
    .map((c) => c.id)
    .sort();
  assert.deepEqual(
    sunday
      .filter((c) => !c.status.open)
      .map((c) => c.id)
      .sort(),
    closedSunday,
  );
  assert.ok(closedSunday.includes('paws-and-brew'));
  // Hours not listed: after open cafes, before closed ones.
  const unknown = { ...cafes[1], id: 'no-hours', name: 'No hours', hours: null };
  assert.deepEqual(
    cafesByDistance([cafes[0], unknown, cafes[3]], fix, at(25, 10)).map((c) => c.id),
    ['cafe-4', 'no-hours', 'paws-and-brew'],
  );
  // Without a location: in name order (Cafe2 before Cafe10), no distances.
  const unsorted = cafesByDistance(
    cafes.filter((c) => c.type === 'cafe'),
    null,
    at(22, 9),
  );
  assert.deepEqual(
    unsorted.slice(0, 3).map((c) => c.name),
    ['Cafe1 (Mock Data)', 'Cafe2 (Mock Data)', 'Cafe3 (Mock Data)'],
  );
  assert.equal(unsorted.at(-1).name, 'Cafe10 (Mock Data)');
  assert.equal(unsorted[0].proximity, null);
});

test('open now, closed until later today, tomorrow or another day', () => {
  assert.deepEqual(openStatus(hours, at(22, 9)), { open: true, label: 'Open until 4:00 pm' });
  assert.deepEqual(openStatus(hours, at(22, 6, 30)), { open: false, label: 'Closed · opens 7:00 am' });
  assert.deepEqual(openStatus(hours, at(22, 16)), { open: false, label: 'Closed · opens tomorrow 7:00 am' });
  assert.deepEqual(openStatus(hours, at(24, 15)), { open: false, label: 'Closed · opens Mon 7:00 am' });
  assert.deepEqual(openStatus(null), { open: null, label: 'Hours not listed' });
  assert.deepEqual(openStatus({ mon: null }, at(22, 9)), { open: false, label: 'Closed' });
});

test('opening hours for the week start on Monday and mark today', () => {
  const week = weekHours(hours, at(22, 9));
  assert.equal(week.length, 7);
  assert.deepEqual(week[0], { day: 'Monday', text: '7:00 am – 4:00 pm', today: false });
  assert.equal(week[3].today, true);
  assert.equal(week[6].text, 'Closed');
  assert.equal(formatTime('12:30'), '12:30 pm');
  assert.equal(formatTime('00:05'), '12:05 am');
});

test('a cafe document is checked before it is shown', () => {
  assert.equal(normalizeCafe('x', { name: 'No location' }), null);
  assert.equal(normalizeCafe('x', { latitude: 1, longitude: 1 }), null);
  const cafe = normalizeCafe('x', {
    name: 'Cafe',
    latitude: -37.8,
    longitude: 144.96,
    imageUrl: 'http://not-secure.example/a.jpg',
    hours: { mon: { open: '9:00', close: '17:00' }, tue: { open: '17:00', close: '09:00' }, wed: weekdays },
    rewards: {
      b: { name: 'B', points: 200, order: 2, imageUrl: 'https://img.example/b.jpg' },
      a: { name: 'A', points: 300, order: 1 },
      free: { name: 'Free', points: 0 },
      half: { name: 'Half', points: 1.5 },
      blank: { points: 10 },
    },
  });
  assert.equal(cafe.imageUrl, null, 'only https photos');
  assert.equal(cafe.hours.mon, null, 'bad time format');
  assert.equal(cafe.hours.tue, null, 'closes before it opens');
  assert.deepEqual(cafe.hours.wed, weekdays);
  assert.deepEqual(
    cafe.rewards.map((r) => r.id),
    ['a', 'b'],
  );
  assert.equal(cafe.rewards[1].imageUrl, 'https://img.example/b.jpg');
  assert.equal(normalizeCafe('x', { name: 'Gone', latitude: 0, longitude: 0, active: false }).active, false);
});

test('the bundled venue list is valid, labelled as mock data, and its first 3 keep the original reward prices', () => {
  const cafes = cafesFromMap(bundled.cafes);
  assert.deepEqual([...new Set(cafes.map((c) => c.type))].sort(), ['cafe', 'restaurant'], 'cafes and restaurants');
  assert.ok(
    cafes.every((c) => c.name.endsWith(' (Mock Data)')),
    'every placeholder venue is labelled',
  );
  assert.equal(cafes.length, Object.keys(bundled.cafes).length);
  assert.ok(cafes.length > 10, 'enough venues to show "Show further"');
  for (const cafe of cafes) {
    assert.ok(cafe.address && cafe.hours && cafe.rewards.length, cafe.id);
    assert.equal(cafe.rewards.length, Object.keys(bundled.cafes[cafe.id].rewards).length, `${cafe.id} reward left out`);
  }
  const price = (cafe, reward) => bundled.cafes[cafe].rewards[reward].points;
  assert.deepEqual(
    [
      price('paws-and-brew', 'coffee'),
      price('paws-and-brew', 'dog-treat'),
      price('green-leaf', 'green-tea'),
      price('green-leaf', 'snack'),
      price('corner-cafe', 'latte'),
      price('corner-cafe', 'cookie'),
    ],
    [300, 180, 250, 200, 350, 150],
  );
});

test('walking time and directions', () => {
  assert.equal(walkingTime(480), 'about 6 min walk');
  assert.equal(walkingTime(10), 'about 1 min walk');
  assert.equal(walkingTime(12080), 'about 2 h 31 min walk');
  assert.equal(walkingTime(9600), 'about 2 h walk');
  assert.equal(walkingTime(NaN), '');
  assert.equal(
    directionsUrl({ latitude: -37.8, longitude: 144.96 }),
    'https://www.google.com/maps/dir/?api=1&destination=-37.8,144.96',
  );
});

test('venue filters: restaurants or cafes, open now, distance 0–10 km (10 = anything further)', () => {
  assert.equal(DISTANCE_MAX_KM, 10);
  const here = { coords: { latitude: -37.7983, longitude: 144.961, accuracy: 10 } };
  const venues = cafesByDistance(cafesFromMap(bundled.cafes), here, at(22, 19)); // Thursday 7 pm: cafes closed
  assert.equal(filterVenues(venues, NO_VENUE_FILTERS).length, venues.length);
  assert.ok(filterVenues(venues, { type: 'restaurant' }).every((v) => v.type === 'restaurant'));
  assert.equal(filterVenues(venues, { type: 'cafe' }).length, venues.filter((v) => v.type === 'cafe').length);
  const open = filterVenues(venues, { openOnly: true });
  assert.ok(open.length > 0 && open.every((v) => v.status.open) && open.every((v) => v.type === 'restaurant'));
  const near = filterVenues(venues, { maxKm: 0.5 });
  assert.ok(near.length > 0 && near.every((v) => v.proximity.meters <= 500));
  const far = filterVenues(venues, { minKm: 1 });
  assert.ok(far.every((v) => v.proximity.meters >= 1000));
  // A venue 30 km away still shows with the slider at 10 km (the top includes further).
  const remote = { ...venues[0], id: 'remote', proximity: { meters: 30000 } };
  assert.ok(
    filterVenues([remote], NO_VENUE_FILTERS).length === 1 && filterVenues([remote], { maxKm: 9.5 }).length === 0,
  );
  // Without a location the distance filter can't apply, so nothing is hidden by it.
  assert.equal(filterVenues(cafesByDistance(cafesFromMap(bundled.cafes), null), { maxKm: 1 }).length, venues.length);
  assert.equal(venueFiltersActive(NO_VENUE_FILTERS), false);
  assert.equal(venueFiltersActive({ ...NO_VENUE_FILTERS, openOnly: true }), true);
});
