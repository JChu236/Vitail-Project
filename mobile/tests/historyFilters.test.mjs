import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/historyFilters.js', import.meta.url), 'utf8');
const {
  EMPTY_HISTORY_RANGE: empty,
  compileHistoryRange: compile,
  matchesHistoryRange: matches,
  sliderMax,
  rangeIsActive,
} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const input = (overrides) => ({ ...empty, ...overrides });

test('date range (DD/MM/YYYY) includes the entire local final day and supports one-sided limits', () => {
  const range = compile(input({ from: '01/10/2026', to: '01/10/2026' }));
  assert.equal(range.from, new Date(2026, 9, 1).getTime());
  assert.equal(range.toExclusive, new Date(2026, 9, 2).getTime());
  for (const atMs of [range.from, range.toExclusive - 1]) assert.equal(matches({ atMs }, range), true);
  for (const atMs of [range.from - 1, range.toExclusive, NaN]) assert.equal(matches({ atMs }, range), false);
  assert.equal(matches({ atMs: new Date(2025, 1, 1).getTime() }, compile(input({ to: '01/10/2026' }))), true);
  assert.equal(matches({ atMs: new Date(2027, 1, 1).getTime() }, compile(input({ from: '01/10/2026' }))), true);
});

test('invalid dates, rollover, ISO dates, reversed bounds and reversed points reject without changing inputs', () => {
  for (const overrides of [
    { from: '29/02/2026' },
    { to: '01/13/2026' },
    { from: '2026-10-01' },
    { from: '02/10/2026', to: '01/10/2026' },
    { kind: 'earned', min: 50, max: 10 },
  ])
    assert.throws(() => compile(input(overrides)));
  assert.doesNotThrow(() => compile(input({ from: '29/02/2024' })));
  assert.match(
    (() => {
      try {
        compile(input({ from: '2026-10-01' }));
      } catch (e) {
        return e.message;
      }
    })(),
    /DD\/MM\/YYYY/,
  );
  const draft = input({ from: '01/10/2026', kind: 'spent', min: 100, max: 300 });
  const before = structuredClone(draft);
  compile(draft);
  assert.deepEqual(draft, before);
});

test('points earned / spent: only one kind at a time, inclusive min and max, no fabricated imported costs', () => {
  const entries = [
    { type: 'walk', points: 8 },
    { type: 'bonus', points: 20 },
    { type: 'claim', cost: 150 },
    { type: 'claim', cost: 0 },
    { type: 'legacy-claim' },
  ];
  const before = structuredClone(entries);
  const which = (overrides) => entries.map((e) => matches(e, compile(input(overrides))));
  assert.deepEqual(which({}), [true, true, true, true, true], 'no kind ticked: no points filter');
  assert.deepEqual(which({ kind: 'earned', min: 0, max: 1000 }), [true, true, false, false, false]);
  assert.deepEqual(which({ kind: 'earned', min: 8, max: 8 }), [true, false, false, false, false]);
  assert.deepEqual(which({ kind: 'spent', min: 0, max: 1000 }), [false, false, true, true, false]);
  assert.deepEqual(which({ kind: 'spent', min: 100, max: 150 }), [false, false, true, false, false]);
  assert.deepEqual(
    which({ kind: 'nonsense', min: 0, max: 1 }),
    [true, true, true, true, true],
    'unknown kinds are ignored',
  );
  assert.deepEqual(entries, before);
});

test('slider runs to the balance rounded up to the next 100, never below 1000', () => {
  for (const [balance, top] of [
    [0, 1000],
    [-50, 1000],
    [999, 1000],
    [1000, 1000],
    [1001, 1100],
    [1450, 1500],
    [2300, 2300],
    [undefined, 1000],
  ])
    assert.equal(sliderMax(balance), top);
  assert.equal(rangeIsActive(empty), false);
  assert.equal(rangeIsActive(input({ kind: 'spent' })), true);
  assert.equal(rangeIsActive(input({ to: '01/10/2026' })), true);
});

test('date and points conditions combine and the filter icon sits in the title row beside the dog photo', async () => {
  const range = compile(input({ from: '01/10/2026', to: '02/10/2026', kind: 'earned', min: 8, max: 16 }));
  assert.equal(matches({ type: 'walk', points: 8, atMs: new Date(2026, 9, 2, 23).getTime() }, range), true);
  assert.equal(matches({ type: 'walk', points: 7, atMs: range.from }, range), false);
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
  assert.match(screen, /filter\(\(entry\) => matchesHistoryRange\(entry, range\)\)/);
  assert.match(screen, /accessibilityLabel="Filter history by date and points"/);
  const titleRow = screen.slice(
    screen.indexOf('<View style={styles.titleRow}>'),
    screen.indexOf('<DogAvatarButton />'),
  );
  assert.match(titleRow, /Filter history by date and points/);
  // Filtered records, then one page of 10, grouped by day.
  assert.match(screen, /const page = historyPage\(records, pageStart\)/);
  assert.match(screen, /groupHistoryRows\(page\.records\)/);
  assert.match(screen, /accessibilityRole="checkbox"/);
  assert.match(screen, /<RangeSlider\s+min=\{0\}\s+max=\{pointsTop\}/);
});
