import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const math = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const source = (await readFile(new URL('../src/services/rewardDistance.js', import.meta.url), 'utf8')).replace(
  "'./walkMath'",
  JSON.stringify(toUrl(math)),
);
const { cafeProximity, formatDistance, CLAIM_RADIUS_M } = await import(toUrl(source));

const cafe = { latitude: -37.7983, longitude: 144.961 };
const fix = (metersNorth, accuracy = 10) => ({
  coords: { latitude: cafe.latitude + metersNorth / 111195, longitude: cafe.longitude, accuracy },
});

test('a reward can only be claimed within 150 m of the cafe', () => {
  assert.equal(CLAIM_RADIUS_M, 150);
  assert.equal(cafeProximity(cafe, fix(20)).near, true);
  assert.equal(cafeProximity(cafe, fix(140)).near, true);
  assert.equal(cafeProximity(cafe, fix(170)).near, false);
  assert.equal(cafeProximity(cafe, fix(1200)).near, false);
  assert.ok(Math.abs(cafeProximity(cafe, fix(1200)).meters - 1200) < 2);
});

test('an imprecise location reading is not enough, even right next to the cafe', () => {
  const result = cafeProximity(cafe, fix(10, 400));
  assert.equal(result.near, false);
  assert.equal(result.imprecise, true);
});

test('no location means no distance', () => {
  assert.equal(cafeProximity(cafe, null), null);
  assert.equal(cafeProximity(cafe, { coords: {} }), null);
});

test('distances read naturally', () => {
  assert.equal(formatDistance(4), '10 m');
  assert.equal(formatDistance(84), '80 m');
  assert.equal(formatDistance(450), '450 m');
  assert.equal(formatDistance(1234), '1.2 km');
  assert.equal(formatDistance(15400), '15 km');
  assert.equal(formatDistance(NaN), '');
});
