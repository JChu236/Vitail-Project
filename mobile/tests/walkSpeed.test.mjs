import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const { fixSpeedKmh, overSpeedCount, formatPace, AUTO_END_KMH, AUTO_END_READINGS } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);

const fix = (metersNorth, t, extra = {}) => ({
  timestamp: t,
  coords: { latitude: -37.8 + metersNorth / 111195, longitude: 144.96, accuracy: 8, ...extra },
});

test('walks end above 25 km/h after 2 accurate readings in a row', () => {
  assert.equal(AUTO_END_KMH, 25);
  assert.equal(AUTO_END_READINGS, 2);
});

test('speed comes from the phone when it reports one, otherwise from distance over time', () => {
  assert.ok(Math.abs(fixSpeedKmh(null, fix(0, 0, { speed: 10 })) - 36) < 0.01);
  assert.ok(Math.abs(fixSpeedKmh(fix(0, 0), fix(50, 10000)) - 18) < 0.2);
  assert.equal(fixSpeedKmh(null, fix(0, 0)), null);
});

test('walking pace never counts; car speed counts; one spike is not enough on its own', () => {
  let n = 0;
  n = overSpeedCount(n, fix(0, 0), fix(14, 10000)); // ~5 km/h walk
  assert.equal(n, 0);
  n = overSpeedCount(n, fix(14, 10000), fix(150, 20000)); // ~49 km/h
  assert.equal(n, 1);
  n = overSpeedCount(n, fix(150, 20000), fix(160, 30000)); // back to walking
  assert.equal(n, 0, 'a single spike resets');
  n = overSpeedCount(n, fix(160, 30000), fix(300, 40000));
  n = overSpeedCount(n, fix(300, 40000), fix(440, 50000));
  assert.equal(n, AUTO_END_READINGS, 'two fast readings in a row');
});

test('inaccurate readings are ignored for the speed check', () => {
  assert.equal(overSpeedCount(1, fix(0, 0), fix(500, 10000, { accuracy: 80 })), 1);
});

test('pace in minutes per km', () => {
  assert.equal(formatPace(1000, 750), '12:30 /km');
  assert.equal(formatPace(2500, 1500), '10:00 /km');
  assert.equal(formatPace(20, 60), '', 'needs some distance first');
  assert.equal(formatPace(100, 0), '');
});
