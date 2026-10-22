import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const math = await read('../src/services/walkMath.js');
const distance = (await read('../src/services/rewardDistance.js')).replace("'./walkMath'", JSON.stringify(toUrl(math)));
const source = (await read('../src/services/cafes.js')).replace("'./rewardDistance'", JSON.stringify(toUrl(distance)));
const {
  FIRST_COUNT, MORE_COUNT, cafesByDistance, cafesFromMap, directionsUrl, formatTime, normalizeCafe,
  openStatus, visibleCafeCount, walkingTime, weekHours,
} = await import(toUrl(source));
const bundled = JSON.parse(await read('../src/data/cafes.json'));

const weekdays = { open: '07:00', close: '16:00' };
const hours = { mon: weekdays, tue: weekdays, wed: weekdays, thu: weekdays, fri: weekdays, sat: { open: '08:00', close: '14:00' }, sun: null };
// 22 Oct 2026 is a Thursday.
const at = (day, hh, mm = 0) => new Date(2026, 9, day, hh, mm);

test('the list shows the nearest 5, then 3 more each time "Show more" is pressed', () => {
  assert.equal(FIRST_COUNT, 5);
  assert.equal(MORE_COUNT, 3);
  assert.equal(visibleCafeCount(10, 0), 5);
  assert.equal(visibleCafeCount(10, 1), 8);
  assert.equal(visibleCafeCount(10, 2), 10);
  assert.equal(visibleCafeCount(3, 0), 3);
});

test('open cafes come first, each group nearest first from where the user is', () => {
  const cafes = cafesFromMap(bundled.cafes);
  const fix = { coords: { latitude: -37.7983, longitude: 144.961, accuracy: 10 } };
  // Thursday 9 am: everything is open, so it's purely by distance.
  const sorted = cafesByDistance(cafes, fix, at(22, 9));
  assert.equal(sorted[0].id, 'paws-and-brew');
  assert.equal(sorted[0].proximity.near, true);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i - 1].proximity.meters <= sorted[i].proximity.meters);
  // Sunday 10 am: Cafe1 (nearest), Cafe3, Cafe5, Cafe7 and Cafe9 are closed, so they go last.
  const sunday = cafesByDistance(cafes, fix, at(25, 10));
  const firstClosed = sunday.findIndex((c) => !c.status.open);
  assert.equal(firstClosed, 5);
  assert.ok(sunday.slice(firstClosed).every((c) => c.status.open === false));
  assert.deepEqual(sunday.slice(firstClosed).map((c) => c.id).sort(), ['cafe-5', 'cafe-7', 'cafe-9', 'corner-cafe', 'paws-and-brew']);
  for (const group of [sunday.slice(0, firstClosed), sunday.slice(firstClosed)]) {
    for (let i = 1; i < group.length; i++) assert.ok(group[i - 1].proximity.meters <= group[i].proximity.meters);
  }
  // Hours not listed: after open cafes, before closed ones.
  const unknown = { ...cafes[1], id: 'no-hours', name: 'No hours', hours: null };
  assert.deepEqual(cafesByDistance([cafes[0], unknown, cafes[3]], fix, at(25, 10)).map((c) => c.id), ['cafe-4', 'no-hours', 'paws-and-brew']);
  // Without a location: in name order (Cafe2 before Cafe10), no distances.
  const unsorted = cafesByDistance(cafes, null, at(22, 9));
  assert.deepEqual(unsorted.slice(0, 3).map((c) => c.name), ['Cafe1 (Mock Data)', 'Cafe2 (Mock Data)', 'Cafe3 (Mock Data)']);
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
    name: 'Cafe', latitude: -37.8, longitude: 144.96, imageUrl: 'http://not-secure.example/a.jpg',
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
  assert.deepEqual(cafe.rewards.map((r) => r.id), ['a', 'b']);
  assert.equal(cafe.rewards[1].imageUrl, 'https://img.example/b.jpg');
  assert.equal(normalizeCafe('x', { name: 'Gone', latitude: 0, longitude: 0, active: false }).active, false);
});

test('the bundled cafe list is valid, labelled as mock data, and its first 3 keep the original reward prices', () => {
  const cafes = cafesFromMap(bundled.cafes);
  assert.ok(cafes.every((c) => c.name.endsWith(' (Mock Data)')), 'every placeholder venue is labelled');
  assert.equal(cafes.length, Object.keys(bundled.cafes).length);
  assert.ok(cafes.length > FIRST_COUNT, 'enough cafes to show "Show more"');
  for (const cafe of cafes) {
    assert.ok(cafe.address && cafe.hours && cafe.rewards.length, cafe.id);
    assert.equal(cafe.rewards.length, Object.keys(bundled.cafes[cafe.id].rewards).length, `${cafe.id} reward left out`);
  }
  const price = (cafe, reward) => bundled.cafes[cafe].rewards[reward].points;
  assert.deepEqual([price('paws-and-brew', 'coffee'), price('paws-and-brew', 'dog-treat'), price('green-leaf', 'green-tea'),
    price('green-leaf', 'snack'), price('corner-cafe', 'latte'), price('corner-cafe', 'cookie')], [300, 180, 250, 200, 350, 150]);
});

test('walking time and directions', () => {
  assert.equal(walkingTime(480), 'about 6 min walk');
  assert.equal(walkingTime(10), 'about 1 min walk');
  assert.equal(walkingTime(NaN), '');
  assert.equal(directionsUrl({ latitude: -37.8, longitude: 144.96 }), 'https://www.google.com/maps/dir/?api=1&destination=-37.8,144.96');
});
