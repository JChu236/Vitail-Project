import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const math = toUrl(await read('../src/services/walkMath.js'));
const distance = toUrl((await read('../src/services/rewardDistance.js')).replace("'./walkMath'", JSON.stringify(math)));
const cafesUrl = toUrl(
  (await read('../src/services/cafes.js')).replace("'./rewardDistance'", JSON.stringify(distance)),
);
const source = (await read('../src/services/places.js'))
  .replace("'./walkMath'", JSON.stringify(math))
  .replace("'./cafes'", JSON.stringify(cafesUrl));
const {
  PLACE_TYPES,
  VISIT_GAP_MS,
  checkInPlaces,
  checkInState,
  formatRemaining,
  geofence,
  normalizePlace,
  placeLabel,
  placesFromMap,
  rewardsVenueFor,
  updateVisits,
} = await import(toUrl(source));
const { cafesByDistance, cafesFromMap } = await import(cafesUrl);
const { pageOf } = await import(toUrl(await read('../src/services/paging.js')));
const venues = cafesFromMap(JSON.parse(await read('../src/data/cafes.json')).cafes);
const bundled = JSON.parse(await read('../src/data/places.json'));

const cafe = normalizePlace('cafe-a', {
  name: 'Cafe A',
  type: 'cafe',
  latitude: -37.7983,
  longitude: 144.9612,
  radius: 50,
});
const park = normalizePlace('park', {
  name: 'Park',
  type: 'dog_park',
  latitude: -37.799,
  longitude: 144.961,
  alwaysOpen: true,
});
// metersNorth of the cafe, with the given GPS accuracy.
const fix = (metersNorth, accuracy = 10) => ({
  coords: { latitude: cafe.latitude + metersNorth / 111195, longitude: cafe.longitude, accuracy },
});
const MIN = 60000;

test('minimum stays: dog park 5 min, cafe 10 min, restaurant 20 min', () => {
  assert.equal(PLACE_TYPES.dog_park.minutes, 5);
  assert.equal(PLACE_TYPES.cafe.minutes, 10);
  assert.equal(PLACE_TYPES.restaurant.minutes, 20);
});

test('inside the area: restaurants and cafes within 80 m, dog parks by their own size', () => {
  assert.equal(cafe.radius, 80, 'set to 50 in the document, but cafes always use 80 m');
  assert.equal(geofence(cafe, fix(70)).inside, true);
  assert.equal(geofence(cafe, fix(95)).inside, false);
  assert.ok(Math.abs(geofence(cafe, fix(95)).meters - 95) < 1);
  const restaurant = normalizePlace('r', { name: 'R', type: 'restaurant', latitude: 0, longitude: 0, radius: 300 });
  assert.equal(restaurant.radius, 80);
  const bigPark = normalizePlace('big', { name: 'Big', type: 'dog_park', latitude: 0, longitude: 0, radius: 220 });
  assert.equal(bigPark.radius, 220);
  assert.deepEqual([geofence(cafe, fix(10, 90)).inside, geofence(cafe, fix(10, 90)).imprecise], [false, true]);
  assert.equal(park.radius, 150, 'default area for the type');
});

test('arriving starts a visit, staying keeps it, leaving ends it', () => {
  let { visits, arrived } = updateVisits({}, [cafe], fix(10), 1000);
  assert.deepEqual(arrived, ['cafe-a']);
  assert.deepEqual(visits['cafe-a'], { arrivedAt: 1000, lastSeen: 1000 });
  ({ visits, arrived } = updateVisits(visits, [cafe], fix(20), 1000 + 5 * MIN));
  assert.deepEqual(arrived, []);
  assert.equal(visits['cafe-a'].arrivedAt, 1000, 'still the first arrival');
  // A blurry reading neither keeps nor ends it.
  ({ visits } = updateVisits(visits, [cafe], fix(300, 500), 1000 + 6 * MIN));
  assert.equal(visits['cafe-a'].lastSeen, 1000 + 5 * MIN);
  ({ visits } = updateVisits(visits, [cafe], fix(300), 1000 + 7 * MIN));
  assert.equal(visits['cafe-a'], undefined, 'left');
});

test('a long gap between readings starts the timer again', () => {
  const { visits } = updateVisits({}, [cafe], fix(10), 0);
  const later = updateVisits(visits, [cafe], fix(10), VISIT_GAP_MS + 1);
  assert.deepEqual(later.arrived, ['cafe-a']);
  assert.equal(later.visits['cafe-a'].arrivedAt, VISIT_GAP_MS + 1);
});

test('check-in states: away with distance, countdown, ready, closed, done, used', () => {
  const visit = { arrivedAt: 0, lastSeen: 0 };
  assert.deepEqual(checkInState(cafe, { fix: fix(450), visit: null, open: true, now: 0 }), {
    kind: 'away',
    meters: checkInState(cafe, { fix: fix(450), open: true }).meters,
    imprecise: false,
  });
  assert.ok(Math.abs(checkInState(cafe, { fix: fix(450), open: true }).meters - 450) < 1);
  assert.deepEqual(checkInState(cafe, { fix: null, open: true }), { kind: 'away', meters: null, imprecise: false });
  const waiting = checkInState(cafe, { fix: fix(10), visit, open: true, now: 4 * MIN });
  assert.equal(waiting.kind, 'waiting');
  assert.equal(waiting.remainingMs, 6 * MIN);
  assert.ok(Math.abs(waiting.progress - 0.4) < 1e-9);
  assert.equal(checkInState(cafe, { fix: fix(10), visit, open: true, now: 10 * MIN }).kind, 'ready');
  assert.equal(
    checkInState(park, { fix: fix(10), visit, open: true, now: 5 * MIN }).kind,
    'ready',
    'dog park after 5 min',
  );
  assert.equal(checkInState(cafe, { fix: fix(10), visit, open: false, now: 10 * MIN }).kind, 'closed');
  assert.equal(checkInState(cafe, { fix: fix(10), visit, open: true, checkedInToday: 'cafe-a' }).kind, 'done');
  assert.equal(checkInState(cafe, { fix: fix(10), visit, open: true, checkedInToday: 'park' }).kind, 'used');
});

test('countdown shows minutes:seconds, rounding up', () => {
  assert.equal(formatRemaining(6 * MIN), '6:00');
  assert.equal(formatRemaining(5 * MIN + 1), '5:01');
  assert.equal(formatRemaining(400), '0:01');
  assert.equal(formatRemaining(0), '0:00');
});

test('a place document is checked before it is shown', () => {
  assert.equal(normalizePlace('x', { name: 'X', type: 'pub', latitude: 0, longitude: 0 }), null, 'unknown type');
  assert.equal(normalizePlace('x', { name: 'X', type: 'cafe' }), null, 'no location');
  assert.equal(
    normalizePlace('x', { name: 'X', type: 'dog_park', latitude: 0, longitude: 0, radius: 5000 }).radius,
    150,
    'silly park size → default',
  );
  const p = normalizePlace('x', {
    name: 'X',
    type: 'dog_park',
    latitude: 0,
    longitude: 0,
    alwaysOpen: true,
    hours: { mon: null },
  });
  assert.equal(p.alwaysOpen, true);
  assert.equal(p.hours, null);
});

test('one shared list: dog parks from places, every partner cafe and restaurant from the venues', () => {
  const parks = placesFromMap(bundled.places);
  assert.ok(parks.length >= 10 && parks.every((p) => p.type === 'dog_park'), 'places.json holds only dog parks');
  const all = checkInPlaces(parks, venues);
  assert.equal(all.length, parks.length + venues.length);
  assert.ok(
    parks.every((p) => !p.name.includes('Mock Data')),
    'real parks, no mock ones',
  );
  assert.ok(
    venues.every((v) => v.name.endsWith(' (Mock Data)')),
    'partner venues are still mock data',
  );
  // Every partner venue, with the same name, hours and location as on the Rewards page.
  for (const venue of venues) {
    const place = all.find((p) => p.id === venue.id);
    assert.ok(place, venue.id);
    assert.deepEqual(
      [place.name, place.hours, place.latitude, place.longitude, place.type, place.radius],
      [venue.name, venue.hours, venue.latitude, venue.longitude, venue.type, 80],
    );
  }
  assert.ok(all.filter((p) => p.type === 'cafe').length > 5 && all.filter((p) => p.type === 'restaurant').length > 5);
  // A partner replaces a place with the same ID; inactive partners aren't listed.
  const dupe = normalizePlace('paws-and-brew', { name: 'Old copy', type: 'cafe', latitude: 0, longitude: 0 });
  assert.equal(checkInPlaces([dupe], venues).find((p) => p.id === 'paws-and-brew').name, 'Cafe1 (Mock Data)');
  assert.ok(!checkInPlaces([], [{ ...venues[0], active: false }]).length);
});

test('the check-in list: open ones first then nearest, 10 at a time; the partner cafe and restaurant at the test spot', () => {
  const all = checkInPlaces(placesFromMap(bundled.places), venues);
  // Thursday 8 am: restaurants aren't open yet, so they go after open places.
  const sorted = cafesByDistance(all, fix(0), new Date(2026, 9, 22, 8));
  const firstClosed = sorted.findIndex((p) => !p.status.open);
  assert.ok(firstClosed > 0 && sorted.slice(firstClosed).every((p) => !p.status.open));
  assert.ok(sorted.slice(firstClosed).some((p) => p.type === 'restaurant'));
  assert.equal(sorted.find((p) => p.type === 'dog_park').status.label, 'Open 24 hours');
  // 10 at a time: closest 10, then the last 10 of the 23.
  assert.deepEqual(
    [pageOf(sorted, 0).items.length, pageOf(sorted, 10).start, pageOf(sorted, 20).start],
    [10, 10, all.length - 10],
  );
  const here = all
    .filter((p) => geofence(p, fix(0)).inside)
    .map((p) => p.id)
    .sort();
  assert.deepEqual(here, ['paws-and-brew', 'restaurant-a']);
});

test('Claim a reward on a check-in page: only partners with rewards, never dog parks', () => {
  const all = checkInPlaces(placesFromMap(bundled.places), venues);
  for (const place of all) {
    const venue = rewardsVenueFor(place, venues);
    if (place.type === 'dog_park') assert.equal(venue, null, place.id);
    else assert.equal(venue?.id, place.id, place.id);
  }
  const noRewards = { ...venues[0], id: 'no-rewards', rewards: [] };
  assert.equal(rewardsVenueFor(checkInPlaces([], [noRewards])[0], [noRewards]), null, 'no rewards, no button');
  const other = normalizePlace('cafe-x', { name: 'X', type: 'cafe', latitude: 0, longitude: 0 });
  assert.equal(rewardsVenueFor(other, venues), null, 'not a partner');
  const linked = normalizePlace('cafe-y', {
    name: 'Y',
    type: 'cafe',
    latitude: 0,
    longitude: 0,
    venueId: 'paws-and-brew',
  });
  assert.equal(rewardsVenueFor(linked, venues).id, 'paws-and-brew');
});

test('real dog parks and beaches: sized from their outlines, beaches labelled "Dog beach"', () => {
  const parks = placesFromMap(bundled.places);
  const byId = Object.fromEntries(parks.map((p) => [p.id, p]));
  const radii = Object.fromEntries(parks.map((p) => [p.id, p.radius]));
  assert.deepEqual(radii, {
    'altona-dog-beach': 250,
    'brighton-dog-beach': 250,
    'footscray-park': 400,
    'ruffey-lake-park': 740,
    'fritsch-holzer-park': 280,
    'victoria-park-abbotsford': 150,
    'princes-park-caulfield': 310,
    'green-gully-reserve': 740,
    'gardiners-reserve': 320,
    'egan-reserve': 180,
  });
  assert.deepEqual(
    parks
      .filter((p) => p.label === 'Dog beach')
      .map((p) => p.id)
      .sort(),
    ['altona-dog-beach', 'brighton-dog-beach'],
  );
  assert.equal(placeLabel(byId['altona-dog-beach']), 'Dog beach');
  assert.equal(placeLabel(byId['footscray-park']), 'Dog park');
  assert.ok(
    parks.every((p) => p.alwaysOpen),
    'public parks: open all the time',
  );
  // Within Melbourne, and each one's own area works: inside at its centre, outside just past its radius.
  for (const park of parks) {
    assert.ok(
      park.latitude < -37.6 && park.latitude > -38.1 && park.longitude > 144.7 && park.longitude < 145.3,
      park.id,
    );
    const at = (metersNorth) => ({
      coords: { latitude: park.latitude + metersNorth / 111195, longitude: park.longitude, accuracy: 10 },
    });
    assert.equal(geofence(park, at(0)).inside, true, park.id);
    assert.equal(geofence(park, at(park.radius + 20)).inside, false, park.id);
  }
});
