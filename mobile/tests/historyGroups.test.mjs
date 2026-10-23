import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const paging = toUrl(await readFile(new URL('../src/services/paging.js', import.meta.url), 'utf8'));
const source = (await readFile(new URL('../src/services/historyGroups.js', import.meta.url), 'utf8')).replace(
  "'./paging'",
  JSON.stringify(paging),
);
const { historyDay, groupHistoryRows, historyPage } = await import(toUrl(source));
const { PAGE_SIZE } = await import(paging);

test('history groups mixed records newest first by local day without changing data', () => {
  const local = (day, hour) => new Date(2026, 9, day, hour).getTime();
  const records = [
    { id: 'walk', type: 'walk', atMs: local(1, 23) },
    { id: 'claim', type: 'claim', atMs: local(2, 0) },
    { id: 'legacy', type: 'legacy-claim', atMs: local(1, 12) },
  ];
  const before = structuredClone(records);
  assert.equal(historyDay(local(1, 23)).label, 'Thu 1 Oct 2026', 'Australian-style heading');
  const rows = groupHistoryRows(records);
  assert.deepEqual(
    rows.map((r) => r.id),
    ['date:2026-10-02', 'claim', 'date:2026-10-01', 'walk', 'legacy'],
  );
  assert.deepEqual(records, before);
  assert.equal(rows[1], records[1]);
  assert.deepEqual(groupHistoryRows([]), []);
});

test('unknown dates appear last and filtered days do not create empty headings', () => {
  const rows = groupHistoryRows([
    { id: 'bad', atMs: NaN },
    { id: 'good', atMs: new Date(2026, 0, 1).getTime() },
  ]);
  assert.deepEqual(
    rows.map((r) => r.id),
    ['date:2026-01-01', 'good', 'date:unknown', 'bad'],
  );
  assert.equal(rows[2].label, 'Unknown date');
  assert.equal(groupHistoryRows([{ id: 'only', atMs: 0 }]).length, 2);
});

test('pending claim has one whole-card button and preserves stored identity and guards', async () => {
  // The History feature: the screen, its rows and its filter.
  const screen = (
    await Promise.all(
      [
        '../src/screens/HistoryScreen.js',
        '../src/components/history/HistoryRow.js',
        '../src/components/history/HistoryFilterSheet.js',
      ].map((path) => readFile(new URL(path, import.meta.url), 'utf8')),
    )
  ).join('\n');
  assert.match(screen, /if \(claim.status !== 'ready'\) return card;/);
  assert.match(screen, /navigation.navigate\('Rewards', \{ claimId: claim.claimId, openedAt: Date.now\(\) \}\)/);
  assert.match(screen, /data=\{groupedRows\}/);
  assert.match(screen, /item.type === 'date-heading'/);
  assert.doesNotMatch(screen, /SwipeWalkRecord|pendingDelete|deleteWalkRecord/);
  assert.equal((screen.match(/navigation.navigate\('Rewards', \{ claimId/g) || []).length, 1);
  // The Redeem button opens the reward list without a claim, so saved points can be spent without walking.
  assert.match(
    screen,
    /accessibilityLabel="Redeem points for a reward"[\s\S]*?navigation.navigate\('Rewards', \{ from: 'history' \}\)/,
  );
});

test('History shows 10 at a time, newest first; the oldest page is always a full 10', () => {
  assert.equal(PAGE_SIZE, 10);
  // 24 records, given oldest first: ids 0 (newest) … 23 (oldest).
  const records = Array.from({ length: 24 }, (_, i) => ({ id: i, atMs: 10000 - i })).reverse();
  const ids = (page) => page.records.map((r) => r.id);
  let page = historyPage(records, 0);
  assert.deepEqual(ids(page), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual([page.newerStart, page.olderStart, page.total], [null, 10, 24]);
  page = historyPage(records, page.olderStart);
  assert.deepEqual(ids(page), [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  // Only 4 left: the last page shows them with the 6 just before.
  page = historyPage(records, page.olderStart);
  assert.deepEqual(ids(page), [14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
  assert.equal(page.olderStart, null);
  // Going back up returns to the pages seen on the way down.
  page = historyPage(records, page.newerStart);
  assert.equal(page.start, 10);
  page = historyPage(records, page.newerStart);
  assert.equal(page.start, 0);
});

test('History paging with 10 or fewer records, and a page that no longer exists', () => {
  const few = Array.from({ length: 7 }, (_, i) => ({ id: i, atMs: 100 - i }));
  assert.deepEqual(historyPage(few, 0), { records: few, start: 0, total: 7, olderStart: null, newerStart: null });
  // Filtering down after paging: falls back to a page that exists.
  assert.equal(historyPage(few, 30).start, 0);
  assert.deepEqual(historyPage([], 0).records, []);
});
