import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/historyCalendar.js', import.meta.url), 'utf8');
const {
  normalizeDateInput: normalize,
  formatDateTyping: typing,
  calendarMonth,
  monthCells,
  calendarDate,
  toIsoDate,
  fromIsoDate,
} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('date typing is Australian DD/MM/YYYY: adds slashes, permits deletion/partial input; blur pads', () => {
  for (const [input, expected] of [
    ['', ''],
    ['21', '21'],
    ['2110', '21/10'],
    ['21102026', '21/10/2026'],
    ['21/10/', '21/10'],
    ['1/1', '11'],
    ['1/2/2026', '1/2/2026'],
    ['1-2-2026', '1/2/2026'],
  ])
    assert.equal(typing(input), expected);
  for (const value of ['21102026', '21/10/2026', '21.10.2026', ' 21-10-2026 '])
    assert.equal(normalize(value), '21/10/2026');
  assert.equal(normalize('1/2/2026'), '01/02/2026');
  assert.equal(normalize('30/02/2026'), '30/02/2026', 'format correction must not silently change impossible days');
  assert.equal(toIsoDate('1/2/2026'), '2026-02-01');
  assert.equal(toIsoDate('2026-02-01'), '', 'ISO typed by hand is not treated as DD/MM/YYYY');
  assert.equal(fromIsoDate('2026-02-01'), '01/02/2026');
});

test('calendar initializes to a valid selected month or today for invalid input', () => {
  const today = new Date(2026, 9, 14);
  assert.deepEqual(calendarMonth('29/02/2024', today), { year: 2024, month: 1 });
  assert.deepEqual(calendarMonth('2024-02-29', today), { year: 2024, month: 1 }, 'the calendar itself passes ISO');
  for (const value of ['', '29/02/2026', '01/13/2026'])
    assert.deepEqual(calendarMonth(value, today), { year: 2026, month: 9 });
  assert.equal(calendarDate(2026, 0, 1), '2026-01-01');
});

test('calendar grids contain only valid month days with correct weekday positions including leap years', () => {
  for (const [year, month, count] of [
    [2024, 1, 29],
    [2026, 1, 28],
    [2026, 9, 31],
    [2026, 3, 30],
    [2026, 11, 31],
  ]) {
    const cells = monthCells(year, month);
    assert.equal(cells.length, 42);
    assert.deepEqual(
      cells.filter(Boolean),
      Array.from({ length: count }, (_, i) => i + 1),
    );
    assert.equal(cells.indexOf(1), new Date(year, month, 1).getDay());
  }
});

test('date controls use the in-app calendar and selection edits only the draft until Apply', async () => {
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
  assert.match(screen, /<HistoryCalendar/);
  assert.match(
    screen,
    /onSelect=\{\(iso\) => \{\s*setDraftRange\(\(previous\) => \(\{ \.\.\.previous, \[key\]: fromIsoDate\(iso\) \}\)\)/,
  );
  assert.match(screen, /setRange\(compileHistoryRange\(normalized\)\)/);
  assert.match(screen, /Keyboard.dismiss\(\)/);
  assert.match(screen, /formatDateTyping\(value\)/);
  const calendar = await readFile(new URL('../src/components/HistoryCalendar.js', import.meta.url), 'utf8');
  assert.match(calendar, /Previous year/);
  assert.match(calendar, /Next month/);
});
