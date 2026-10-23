import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const math = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const mathUrl = `data:text/javascript;base64,${Buffer.from(math).toString('base64')}`;
const rules = (await readFile(new URL('../src/services/pointsRules.js', import.meta.url), 'utf8')).replace(
  "'./walkMath'",
  JSON.stringify(mathUrl),
);
const { awardPoints, dailyActivityPoints, dailyPointTotals, validPointsLedger } = await import(
  `data:text/javascript;base64,${Buffer.from(rules).toString('base64')}`
);
const at = (month, day, year = 2026) => new Date(year, month - 1, day, 12).getTime();
const event = (type, id, fields = {}) => ({ type, id, verified: true, ...fields });

test('daily activity caps remain independent of verification rewards', () => {
  let records = [];
  for (const e of [
    event('daily_goal', 'goal'),
    event('venue_checkin', 'venue', { venueId: 'park' }),
    event('vet_check', 'vet'),
    event('council_registration', 'council', { cycleId: '2026' }),
  ]) {
    const result = awardPoints(records, e, at(1, 1));
    assert.ok(result.awarded > 0);
    records = result.records;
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
  for (const venueId of ['park', 'cafe'])
    assert.equal(awardPoints(first.records, event('venue_checkin', 'v2', { venueId }), at(1, 1)).awarded, 0);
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
  assert.equal(
    awardPoints(first.records, event('council_registration', 'b', { cycleId: 'cycle2' }), at(12, 1)).awarded,
    0,
  );
  assert.equal(
    awardPoints(first.records, event('council_registration', 'b', { cycleId: 'cycle1' }), at(1, 1, 2027)).awarded,
    0,
  );
  assert.equal(
    awardPoints(first.records, event('council_registration', 'b', { cycleId: 'cycle2' }), at(1, 1, 2027)).awarded,
    300,
  );
});

const { STREAK_BONUSES, nextStreakBonus, streakBonusMessage } = await import(
  `data:text/javascript;base64,${Buffer.from(rules).toString('base64')}`
);

test('streak bonuses pay 20 and 100 once per account, outside the 72 daily cap', () => {
  assert.deepEqual(
    STREAK_BONUSES.map((b) => [b.days, b.points]),
    [
      [7, 20],
      [30, 100],
    ],
  );
  const seven = awardPoints([], event('streak_7', 'streak:7'), at(1, 7));
  assert.equal(seven.awarded, 20);
  assert.equal(
    awardPoints(seven.records, event('streak_7', 'streak:7:again'), at(3, 1)).awarded,
    0,
    'never twice, even on a later streak',
  );
  assert.equal(dailyActivityPoints(5000, seven.records, '2026-01-07'), 40, 'not part of Daily Activity');
  assert.equal(awardPoints([], event('streak_7', 'x', { verified: false }), at(1, 7)).awarded, 0);
  assert.equal(nextStreakBonus(seven.records).days, 30);
  const both = awardPoints(seven.records, event('streak_30', 'streak:30'), at(1, 30)).records;
  assert.equal(nextStreakBonus(both), null);
  assert.equal(validPointsLedger(both), true);
});

test('streak card nudges at halfway and in the last two days, until the bonus is earned', () => {
  const msg = (streak, records = [], today = '2026-01-10') => streakBonusMessage(streak, records, today);
  assert.equal(msg(0), "Hit today's goal to start a streak!");
  assert.deepEqual(
    [1, 2, 3].map((s) => msg(s)),
    [null, null, null],
  );
  assert.equal(msg(4), 'Halfway to your 7-day bonus: +20 pts');
  assert.equal(msg(5), '2 more days to your 7-day bonus: +20 pts');
  assert.equal(msg(6), '1 more day to your 7-day bonus: +20 pts');
  const seven = awardPoints([], event('streak_7', 'streak:7'), at(1, 10)).records;
  assert.equal(msg(7, seven), '7-day streak! +20 pts bonus earned', 'celebrated on the day the streak hits 7');
  assert.equal(msg(10, seven), null, 'a bonus added on day 10 is not announced as if day 7 were today');
  assert.equal(msg(8, seven, '2026-01-11'), null, 'then back to the usual caption');
  assert.equal(msg(15, seven, '2026-01-18'), 'Halfway to your 30-day bonus: +100 pts');
  assert.equal(msg(28, seven, '2026-01-31'), '2 more days to your 30-day bonus: +100 pts');
  assert.equal(msg(4, seven, '2026-03-01'), null, 'no 7-day nudge again once it has been earned');
  assert.equal(msg(7, seven, '2026-03-04'), 'One week strong! 7 days in a row', 'reaching 7 again: a cheer, no points');
  const both = awardPoints(seven, event('streak_30', 'streak:30'), at(2, 9)).records;
  assert.equal(msg(30, both, '2026-02-09'), '30-day streak! +100 pts bonus earned');
  assert.equal(msg(29, both, '2026-03-10'), null);
  assert.equal(
    msg(30, both, '2026-04-20'),
    '30 days in a row! A whole month of walks',
    'reaching 30 again: a cheer, no points',
  );
  assert.equal(msg(0, both, '2026-05-01'), "Hit today's goal to start a streak!");
});

test("dailyPointTotals splits today's points by kind and adds up everything earned", () => {
  const today = '2026-10-22';
  const pointRecords = [
    { type: 'daily_goal', date: today, points: 20 },
    { type: 'venue_checkin', date: today, points: 12 },
    { type: 'council_registration', date: today, points: 300 },
    { type: 'streak_7', date: today, points: 20 },
    { type: 'daily_goal', date: '2026-10-21', points: 20 },
  ];
  const totals = dailyPointTotals({
    pointRecords,
    metersByDay: { [today]: 2500, '2026-10-21': 5000 },
    dailyMeters: 2500,
    streak: 7,
    today,
  });
  assert.equal(totals.dailyGoalPoints, 20);
  assert.equal(totals.dailyCheckInPoints, 12);
  assert.equal(totals.dailyVerificationPoints, 300, 'vet and council points are counted separately');
  assert.equal(totals.dailyStreakBonusPoints, 20);
  // Walking 20 (2.5 km) + 40 (5 km, the cap), plus every award.
  assert.equal(totals.totalPoints, 20 + 40 + 20 + 12 + 300 + 20 + 20);
});

test('dailyPointTotals with nothing yet is all zero', () => {
  const totals = dailyPointTotals({
    pointRecords: [],
    metersByDay: {},
    dailyMeters: 0,
    streak: 0,
    today: '2026-10-22',
  });
  assert.equal(totals.totalPoints, 0);
  assert.equal(totals.dailyGoalPoints + totals.dailyCheckInPoints + totals.dailyVerificationPoints, 0);
});
