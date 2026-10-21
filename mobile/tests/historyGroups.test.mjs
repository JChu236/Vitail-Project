import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/historyGroups.js', import.meta.url), 'utf8');
const { historyDay, groupHistoryRows } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('history groups mixed records newest first by local day without changing data', () => {
  const local = (day, hour) => new Date(2026, 9, day, hour).getTime();
  const records = [{ id: 'walk', type: 'walk', atMs: local(1, 23) }, { id: 'claim', type: 'claim', atMs: local(2, 0) }, { id: 'legacy', type: 'legacy-claim', atMs: local(1, 12) }];
  const before = structuredClone(records);
  assert.equal(historyDay(local(1, 23)).label, 'Thu 1 Oct 2026', 'Australian-style heading');
  const rows = groupHistoryRows(records);
  assert.deepEqual(rows.map(r => r.id), ['date:2026-10-02', 'claim', 'date:2026-10-01', 'walk', 'legacy']);
  assert.deepEqual(records, before);
  assert.equal(rows[1], records[1]);
  assert.deepEqual(groupHistoryRows([]), []);
});

test('unknown dates appear last and filtered days do not create empty headings', () => {
  const rows = groupHistoryRows([{ id: 'bad', atMs: NaN }, { id: 'good', atMs: new Date(2026, 0, 1).getTime() }]);
  assert.deepEqual(rows.map(r => r.id), ['date:2026-01-01', 'good', 'date:unknown', 'bad']);
  assert.equal(rows[2].label, 'Unknown date');
  assert.equal(groupHistoryRows([{ id: 'only', atMs: 0 }]).length, 2);
});

test('pending claim has one whole-card button and preserves stored identity and guards', async () => {
  const screen = await readFile(new URL('../src/screens/PointsHistoryScreen.js', import.meta.url), 'utf8');
  assert.match(screen, /if \(claim.status !== 'ready'\) return card;/);
  assert.match(screen, /navigation.navigate\('Rewards', \{ claimId: claim.claimId, openedAt: Date.now\(\) \}\)/);
  assert.match(screen, /data=\{groupedRows\}/);
  assert.match(screen, /item.type === 'date-heading'/);
  assert.doesNotMatch(screen, /SwipeWalkRecord|pendingDelete|deleteWalkRecord/);
  assert.equal((screen.match(/navigation.navigate\('Rewards', \{ claimId/g) || []).length, 1);
  // The Redeem button opens the reward list without a claim, so saved points can be spent without walking.
  assert.match(screen, /accessibilityLabel="Redeem points for a reward"[\s\S]*?navigation.navigate\('Rewards', \{ from: 'history' \}\)/);
});
