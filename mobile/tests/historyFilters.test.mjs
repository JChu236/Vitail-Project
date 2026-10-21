import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/historyFilters.js', import.meta.url), 'utf8');
const { EMPTY_HISTORY_RANGE: empty, compileHistoryRange: compile, matchesHistoryRange: matches } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const input = overrides => ({ ...empty, ...overrides });

test('date range includes the entire local final day and supports one-sided limits', () => {
  const range = compile(input({ from: '2026-10-01', to: '2026-10-01' }));
  assert.equal(range.from, new Date(2026, 9, 1).getTime());
  assert.equal(range.toExclusive, new Date(2026, 9, 2).getTime());
  for (const atMs of [range.from, range.toExclusive - 1]) assert.equal(matches({ atMs }, range), true);
  for (const atMs of [range.from - 1, range.toExclusive, NaN]) assert.equal(matches({ atMs }, range), false);
  assert.equal(matches({ atMs: new Date(2025, 1, 1).getTime() }, compile(input({ to: '2026-10-01' }))), true);
  assert.equal(matches({ atMs: new Date(2027, 1, 1).getTime() }, compile(input({ from: '2026-10-01' }))), true);
});

test('invalid dates, rollover, reversed bounds and invalid points reject without changing inputs', () => {
  for (const overrides of [{ from: '2026-02-29' }, { to: '2026-13-01' }, { from: '10/01/2026' }, { from: '2026-10-02', to: '2026-10-01' }, { minPoints: '20', maxPoints: '8' }, { minPoints: '1.5' }, { maxPoints: 'Infinity' }, { minPoints: '9007199254740992' }]) assert.throws(() => compile(input(overrides)));
  assert.doesNotThrow(() => compile(input({ from: '2024-02-29' })));
  const draft = input({ from: '2026-10-01', minPoints: '-20' });
  const before = structuredClone(draft); compile(draft); assert.deepEqual(draft, before);
});

test('signed point ranges include boundaries, zero and retained walk receipts without fabricating imported costs', () => {
  const entries = [{ type: 'walk', points: 8, detailsDeleted: true }, { type: 'claim', cost: 20 }, { type: 'claim', cost: 0 }, { type: 'legacy-claim' }];
  const before = structuredClone(entries);
  assert.deepEqual(entries.map(e => matches(e, compile(input({ minPoints: '-20', maxPoints: '8' })))), [true, true, true, false]);
  assert.deepEqual(entries.map(e => matches(e, compile(input({ minPoints: '0', maxPoints: '0' })))), [false, false, true, false]);
  assert.deepEqual(entries.map(e => matches(e, compile(empty))), [true, true, true, true]);
  assert.equal(matches(entries[1], compile(input({ maxPoints: '-21' }))), false);
  assert.deepEqual(entries, before);
});

test('date and points conditions combine and the icon appears between tabs and date rows', async () => {
  const range = compile(input({ from: '2026-10-01', to: '2026-10-02', minPoints: '8', maxPoints: '16' }));
  assert.equal(matches({ type: 'walk', points: 8, atMs: new Date(2026, 9, 2, 23).getTime() }, range), true);
  assert.equal(matches({ type: 'walk', points: 7, atMs: range.from }, range), false);
  const screen = await readFile(new URL('../src/screens/IntegratedPointsHistoryScreen.js', import.meta.url), 'utf8');
  assert.match(screen, /filter\(entry => matchesHistoryRange\(entry, range\)\)/);
  assert.match(screen, /accessibilityLabel="Filter history by date and points"/);
  assert.ok(screen.indexOf('{controls}') < screen.indexOf('style={styles.rangeToolbar}'));
  assert.match(screen, /const groupedRows = groupHistoryRows\(records\)/);
});
