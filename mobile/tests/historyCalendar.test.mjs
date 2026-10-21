import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/historyCalendar.js', import.meta.url), 'utf8');
const { normalizeDateInput: normalize, formatDateTyping: typing, calendarMonth, monthCells, calendarDate } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('date typing adds separators and permits deletion/partial input; blur pads separated dates', () => {
  for (const [input, expected] of [['', ''], ['2026', '2026'], ['202610', '2026-10'], ['20261001', '2026-10-01'], ['2026-10-', '2026-10'], ['2026-1', '2026-1'], ['2026/1/5', '2026-1-5']]) assert.equal(typing(input), expected);
  for (const value of ['20261001', '2026/10/1', '2026.10.1', ' 2026-10-01 ']) assert.equal(normalize(value), '2026-10-01');
  assert.equal(normalize('2026-1-5'), '2026-01-05');
  assert.equal(normalize('2026-02-30'), '2026-02-30', 'format correction must not silently change impossible days');
});

test('calendar initializes to a valid selected month or today for invalid input', () => {
  const today = new Date(2026, 9, 14);
  assert.deepEqual(calendarMonth('2024-02-29', today), { year: 2024, month: 1 });
  for (const value of ['', '2026-02-29', '2026-13-01']) assert.deepEqual(calendarMonth(value, today), { year: 2026, month: 9 });
  assert.equal(calendarDate(2026, 0, 1), '2026-01-01');
});

test('calendar grids contain only valid month days with correct weekday positions including leap years', () => {
  for (const [year, month, count] of [[2024, 1, 29], [2026, 1, 28], [2026, 9, 31], [2026, 3, 30], [2026, 11, 31]]) {
    const cells = monthCells(year, month);
    assert.equal(cells.length, 42);
    assert.deepEqual(cells.filter(Boolean), Array.from({ length: count }, (_, i) => i + 1));
    assert.equal(cells.indexOf(1), new Date(year, month, 1).getDay());
  }
});

test('date controls use the in-app calendar and selection edits only the draft until Apply', async () => {
  const screen = await readFile(new URL('../src/screens/IntegratedPointsHistoryScreen.js', import.meta.url), 'utf8');
  assert.match(screen, /<HistoryCalendar/);
  assert.match(screen, /onSelect=\{date => \{ setDraftRange/);
  assert.match(screen, /const next = compileHistoryRange\(normalized\)/);
  assert.match(screen, /Keyboard.dismiss\(\)/);
  assert.match(screen, /formatDateTyping\(value\)/);
  const calendar = await readFile(new URL('../src/components/HistoryCalendar.js', import.meta.url), 'utf8');
  assert.match(calendar, /Previous year/);
  assert.match(calendar, /Next month/);
});
