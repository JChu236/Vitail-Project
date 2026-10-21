import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const math = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const mathUrl = `data:text/javascript;base64,${Buffer.from(math).toString('base64')}`;
const rules = (await readFile(new URL('../src/services/pointsRules.js', import.meta.url), 'utf8')).replace("'./walkMath'", JSON.stringify(mathUrl));
const { awardPoints, dailyActivityPoints, validPointsLedger } = await import(`data:text/javascript;base64,${Buffer.from(rules).toString('base64')}`);
const at = (month, day, year = 2026) => new Date(year, month - 1, day, 12).getTime();
const event = (type, id, fields = {}) => ({ type, id, verified: true, ...fields });

test('daily activity caps remain independent of verification rewards', () => {
  let records = [];
  for (const e of [event('daily_goal', 'goal'), event('venue_checkin', 'venue', { venueId: 'park' }),
    event('vet_check', 'vet'), event('council_registration', 'council', { cycleId: '2026' })]) {
    const result = awardPoints(records, e, at(1, 1));
    assert.ok(result.awarded > 0); records = result.records;
  }
  assert.equal(dailyActivityPoints(7000, records, '2026-01-01'), 72);
  assert.equal(records.reduce((sum, r) => sum + r.points, 0) + 40, 572);
  assert.equal(dailyActivityPoints(500, records, '2026-01-02'), 4);
  assert.equal(validPointsLedger(JSON.parse(JSON.stringify(records))), true);
  assert.equal(validPointsLedger([{ ...records[0], points: 200 }]), false);
});

test('goal and check-in cannot be claimed twice; another venue cannot bypass daily cap', () => {
  const goal = awardPoints([], event('daily_goal', 'g1'), at(1, 1));
  assert.equal(awardPoints(goal.records, event('daily_goal', 'g2'), at(1, 1)).awarded, 0);
  const first = awardPoints(goal.records, event('venue_checkin', 'v1', { venueId: 'park' }), at(1, 1));
  for (const venueId of ['park', 'cafe']) assert.equal(awardPoints(first.records, event('venue_checkin', 'v2', { venueId }), at(1, 1)).awarded, 0);
  assert.equal(awardPoints(first.records, event('venue_checkin', 'v3', { venueId: 'park' }), at(1, 2)).awarded, 12);
  assert.equal(awardPoints(first.records, event('vet_check', 'v1'), at(1, 2)).awarded, 0);
  assert.equal(awardPoints([], event('vet_check', 'unverified', { verified: false }), at(1, 1)).awarded, 0);
});

test('vet checks require 60 elapsed days and at most two per calendar year', () => {
  const first = awardPoints([], event('vet_check', 'a'), at(1, 1));
  assert.equal(awardPoints(first.records, event('vet_check', 'b'), first.records[0].at + 59 * 86400000).awarded, 0);
  const second = awardPoints(first.records, event('vet_check', 'b'), first.records[0].at + 60 * 86400000);
  assert.equal(second.awarded, 200);
  assert.equal(awardPoints(second.records, event('vet_check', 'c'), at(8, 1)).awarded, 0);
  const december = awardPoints([], event('vet_check', 'd'), at(12, 31));
  assert.equal(awardPoints(december.records, event('vet_check', 'e'), at(1, 1, 2027)).awarded, 0);
  assert.equal(awardPoints(december.records, event('vet_check', 'e'), at(4, 1, 2027)).awarded, 200);
});

test('registration allows one per year and never repeats the same cycle', () => {
  const first = awardPoints([], event('council_registration', 'a', { cycleId: 'cycle1' }), at(1, 1));
  assert.equal(first.awarded, 300);
  assert.equal(awardPoints(first.records, event('council_registration', 'b', { cycleId: 'cycle2' }), at(12, 1)).awarded, 0);
  assert.equal(awardPoints(first.records, event('council_registration', 'b', { cycleId: 'cycle1' }), at(1, 1, 2027)).awarded, 0);
  assert.equal(awardPoints(first.records, event('council_registration', 'b', { cycleId: 'cycle2' }), at(1, 1, 2027)).awarded, 300);
});
