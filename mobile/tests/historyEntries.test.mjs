import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const math = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const source = (await readFile(new URL('../src/services/historyEntries.js', import.meta.url), 'utf8')).replace(
  "import { walkingPoints } from './walkMath';",
  math,
);
const { buildHistoryEntries, dayTimestamp, matchesHistoryTab, bonusLabel, formatHistoryTime, formatDuration } =
  await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const filters = await readFile(new URL('../src/services/historyFilters.js', import.meta.url), 'utf8');
const { EMPTY_HISTORY_RANGE, compileHistoryRange, matchesHistoryRange } = await import(
  `data:text/javascript;base64,${Buffer.from(filters).toString('base64')}`
);

const claims = [
  {
    claimId: 'VT1',
    cafeName: 'Cafe1',
    rewardName: 'Coffee',
    points: 300,
    status: 'ready',
    createdAt: '2026-10-20T03:00:00.000Z',
  },
  {
    claimId: 'VT2',
    cafeName: 'Cafe2',
    rewardName: 'Tea',
    points: 250,
    status: 'collected',
    createdAt: '2026-10-19T03:00:00.000Z',
    collectedAt: '2026-10-19T04:00:00.000Z',
  },
];
const awards = [
  {
    id: 'goal:2026-10-20',
    type: 'daily_goal',
    points: 20,
    at: new Date(2026, 9, 20, 18).getTime(),
    date: '2026-10-20',
  },
];
const entries = buildHistoryEntries({ walkDays: { '2026-10-20': 6200, '2026-10-19': 2400, bad: 5 }, awards, claims });

test('days without saved walks become one "Earlier walking" row with capped walking points', () => {
  const walks = entries.filter((e) => e.type === 'walk');
  assert.deepEqual(
    walks.map((e) => [e.date, e.points, e.earlier]),
    [
      ['2026-10-20', 40, true],
      ['2026-10-19', 19, true],
    ],
  );
  assert.equal(walks[0].atMs, new Date(2026, 9, 20, 12).getTime());
  assert.ok(Number.isNaN(dayTimestamp('bad')));
});

test('each saved walk is its own row, worth what it added to that day; rows add up to the day', () => {
  const at = (h, m = 0) => new Date(2026, 9, 21, h, m).getTime();
  const walk = (h, meters) => ({
    id: `walk:${at(h)}`,
    date: '2026-10-21',
    startedAt: at(h),
    endedAt: at(h, 30),
    seconds: 1500,
    meters,
    steps: 2000,
  });
  const rows = buildHistoryEntries({ walkDays: { '2026-10-21': 6500 }, walks: [walk(18, 3000), walk(7, 2500)] }).filter(
    (e) => e.type === 'walk',
  );
  // In walking order: 2500 m -> 20 pts, then 3000 m takes the day to 5500 m -> capped at 40 (20 more),
  // and the remaining 1000 m without a walk record earns nothing more.
  assert.deepEqual(
    rows.map((e) => [e.earlier ? 'earlier' : new Date(e.atMs).getHours(), e.meters, e.points]),
    [
      [7, 2500, 20],
      [18, 3000, 20],
      ['earlier', 1000, 0],
    ],
  );
  assert.equal(
    rows.reduce((sum, e) => sum + e.points, 0),
    40,
  );
  const partial = buildHistoryEntries({ walkDays: { '2026-10-21': 4000 }, walks: [walk(9, 1500)] }).filter(
    (e) => e.type === 'walk',
  );
  assert.deepEqual(
    partial.map((e) => [e.earlier || false, e.meters, e.points]),
    [
      [false, 1500, 12],
      [true, 2500, 20],
    ],
  );
  assert.deepEqual(buildHistoryEntries({ walks: [{ id: 'junk' }] }), [], 'invalid walk records are ignored');
});

test('times are shown Australian-style', () => {
  assert.equal(formatHistoryTime(new Date(2026, 9, 21, 18, 5).getTime()), '21/10/2026, 6:05 pm');
  assert.equal(formatHistoryTime(new Date(2026, 0, 2, 0, 30).getTime()), '02/01/2026, 12:30 am');
  assert.equal(formatDuration(1510), '25m 10s');
  assert.equal(formatDuration(3900), '1h 05m');
});

test('bonuses and claims are included with their own amounts', () => {
  const bonus = entries.find((e) => e.type === 'bonus');
  assert.equal(bonus.points, 20);
  assert.equal(bonusLabel(bonus.bonusType), 'Daily goal bonus');
  assert.deepEqual(
    entries.filter((e) => e.type === 'claim').map((e) => [e.merchant, e.cost]),
    [
      ['Cafe1', 300],
      ['Cafe2', 250],
    ],
  );
});

test('tabs: walks include bonuses, unclaimed only shows claims ready to collect', () => {
  const ids = (tab) => entries.filter((e) => matchesHistoryTab(e, tab)).map((e) => e.id);
  assert.equal(ids('all').length, 5);
  assert.deepEqual(ids('walk'), ['walk-day:2026-10-20', 'walk-day:2026-10-19', 'bonus:goal:2026-10-20']);
  assert.deepEqual(ids('claim'), ['claim:VT1', 'claim:VT2']);
  assert.deepEqual(ids('unclaimed'), ['claim:VT1']);
});

test('points filter: earned covers walks and bonuses, spent covers claims', () => {
  const pick = (overrides) =>
    entries
      .filter((e) => matchesHistoryRange(e, compileHistoryRange({ ...EMPTY_HISTORY_RANGE, ...overrides })))
      .map((e) => e.id);
  assert.deepEqual(pick({ kind: 'earned', min: 0, max: 20 }), ['walk-day:2026-10-19', 'bonus:goal:2026-10-20']);
  assert.deepEqual(pick({ kind: 'spent', min: 0, max: 260 }), ['claim:VT2']);
});

test('check-ins: one row each with status, the points once added, and their own tab', () => {
  const sent = new Date(2026, 9, 20, 9).getTime();
  const checkins = [
    { id: 'vet-1', type: 'vet_check', reference: 'INV-1', status: 'approved', submittedAt: sent },
    { id: 'council-1', type: 'council_registration', reference: 'MEL-1', status: 'pending', submittedAt: sent + 1000 },
    {
      id: 'vet-0',
      type: 'vet_check',
      reference: 'INV-0',
      status: 'rejected',
      submittedAt: sent - 1000,
      reviewNote: 'Not found',
    },
  ];
  const awards = [
    {
      id: 'checkin:vet-1',
      type: 'vet_check',
      points: 200,
      date: '2026-10-21',
      at: sent + 86400000,
      checkinId: 'vet-1',
    },
    { id: 'venue:park:2026-10-21', type: 'venue_checkin', points: 12, date: '2026-10-21', at: sent, venueId: 'park' },
    { id: 'goal:2026-10-21', type: 'daily_goal', points: 20, date: '2026-10-21', at: sent },
  ];
  const entries = buildHistoryEntries({ awards, checkins });
  const rows = entries.filter((e) => matchesHistoryTab(e, 'checkin'));
  assert.deepEqual(
    rows.map((e) => [e.checkinType, e.status, e.points]),
    [
      ['vet_check', 'approved', 200],
      ['council_registration', 'pending', null],
      ['vet_check', 'rejected', null],
      ['venue_checkin', 'approved', 12],
    ],
  );
  assert.equal(rows[2].reviewNote, 'Not found');
  assert.ok(
    !entries.some((e) => e.type === 'bonus' && (e.bonusType === 'vet_check' || e.bonusType === 'venue_checkin')),
    'not listed twice',
  );
  assert.ok(entries.some((e) => e.type === 'bonus' && e.bonusType === 'daily_goal'));
  assert.ok(!entries.filter((e) => matchesHistoryTab(e, 'walk')).some((e) => e.type === 'checkin'));
  const earned = compileHistoryRange({ ...EMPTY_HISTORY_RANGE, kind: 'earned', min: 100, max: 1000 });
  assert.deepEqual(
    entries.filter((e) => matchesHistoryRange(e, earned)).map((e) => e.id),
    ['checkin:vet-1'],
    'only added points count',
  );
});
