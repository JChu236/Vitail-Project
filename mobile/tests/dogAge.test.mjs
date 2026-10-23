import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/dogAge.js', import.meta.url), 'utf8');
const { ageInMonths, formatDogAge, birthdayError, todayIso } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);

const on = (y, m, d) => new Date(y, m - 1, d, 12);

test('age is whole months since the birthday, rounded down', () => {
  assert.equal(ageInMonths('2024-03-15', on(2026, 10, 22)), 31);
  assert.equal(ageInMonths('2024-10-23', on(2026, 10, 22)), 23); // one day short of 2 years
  assert.equal(ageInMonths('2024-10-22', on(2026, 10, 22)), 24);
  assert.equal(ageInMonths('2026-10-01', on(2026, 10, 22)), 0);
  assert.equal(ageInMonths('2026-10-22', on(2026, 10, 22)), 0);
});

test('birthdays on the 31st or 29 Feb tick over on the last day of short months', () => {
  assert.equal(ageInMonths('2026-01-31', on(2026, 2, 27)), 0);
  assert.equal(ageInMonths('2026-01-31', on(2026, 2, 28)), 1);
  assert.equal(ageInMonths('2024-02-29', on(2025, 2, 28)), 12);
});

test('missing or impossible birthdays give no age', () => {
  for (const value of [null, '', '2026-02-30', '22/10/2026']) assert.equal(ageInMonths(value, on(2026, 10, 22)), null);
});

test('age shows in years and months', () => {
  assert.equal(formatDogAge(0), 'Under 1 month');
  assert.equal(formatDogAge(1), '1 month');
  assert.equal(formatDogAge(5), '5 months');
  assert.equal(formatDogAge(12), '1 year');
  assert.equal(formatDogAge(13), '1 year 1 month');
  assert.equal(formatDogAge(31), '2 years 7 months');
  assert.equal(formatDogAge(null), '—');
});

test('birthday must be real, not in the future and at most 30 years ago', () => {
  const today = on(2026, 10, 22);
  assert.equal(todayIso(today), '2026-10-22');
  assert.equal(birthdayError('2026-10-22', today), '');
  assert.equal(birthdayError('2020-01-01', today), '');
  assert.match(birthdayError('', today), /real birthday/);
  assert.match(birthdayError('2026-02-30', today), /real birthday/);
  assert.match(birthdayError('2026-10-23', today), /future/);
  assert.match(birthdayError('1990-01-01', today), /30 years/);
});
