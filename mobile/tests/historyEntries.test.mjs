import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const math = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const source = (await readFile(new URL('../src/services/historyEntries.js', import.meta.url), 'utf8'))
  .replace("import { walkingPoints } from './walkMath';", math);
const { buildHistoryEntries, dayTimestamp, matchesHistoryTab, bonusLabel } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const filters = await readFile(new URL('../src/services/historyFilters.js', import.meta.url), 'utf8');
const { EMPTY_HISTORY_RANGE, compileHistoryRange, matchesHistoryRange } = await import(`data:text/javascript;base64,${Buffer.from(filters).toString('base64')}`);

const claims = [
  { claimId: 'VT1', cafeName: 'Cafe1', rewardName: 'Coffee', points: 300, status: 'ready', createdAt: '2026-10-20T03:00:00.000Z' },
  { claimId: 'VT2', cafeName: 'Cafe2', rewardName: 'Tea', points: 250, status: 'collected', createdAt: '2026-10-19T03:00:00.000Z', collectedAt: '2026-10-19T04:00:00.000Z' },
];
const awards = [{ id: 'goal:2026-10-20', type: 'daily_goal', points: 20, at: new Date(2026, 9, 20, 18).getTime(), date: '2026-10-20' }];
const entries = buildHistoryEntries({ walkDays: { '2026-10-20': 6200, '2026-10-19': 2400, bad: 5 }, awards, claims });

test('each walking day becomes one walk row with capped walking points', () => {
  const walks = entries.filter((e) => e.type === 'walk');
  assert.deepEqual(walks.map((e) => [e.date, e.points]), [['2026-10-20', 40], ['2026-10-19', 19]]);
  assert.equal(walks[0].atMs, new Date(2026, 9, 20, 12).getTime());
  assert.ok(Number.isNaN(dayTimestamp('bad')));
});

test('bonuses and claims are included with their own amounts', () => {
  const bonus = entries.find((e) => e.type === 'bonus');
  assert.equal(bonus.points, 20);
  assert.equal(bonusLabel(bonus.bonusType), 'Daily goal bonus');
  assert.deepEqual(entries.filter((e) => e.type === 'claim').map((e) => [e.merchant, e.cost]), [['Cafe1', 300], ['Cafe2', 250]]);
});

test('tabs: walks include bonuses, unclaimed only shows claims ready to collect', () => {
  const ids = (tab) => entries.filter((e) => matchesHistoryTab(e, tab)).map((e) => e.id);
  assert.equal(ids('all').length, 5);
  assert.deepEqual(ids('walk'), ['walk:2026-10-20', 'walk:2026-10-19', 'bonus:goal:2026-10-20']);
  assert.deepEqual(ids('claim'), ['claim:VT1', 'claim:VT2']);
  assert.deepEqual(ids('unclaimed'), ['claim:VT1']);
});

test('points range counts bonuses as earned and claims as spent', () => {
  const range = compileHistoryRange({ ...EMPTY_HISTORY_RANGE, minPoints: '-260', maxPoints: '20' });
  assert.deepEqual(entries.filter((e) => matchesHistoryRange(e, range)).map((e) => e.id),
    ['walk:2026-10-19', 'bonus:goal:2026-10-20', 'claim:VT2']);
});
