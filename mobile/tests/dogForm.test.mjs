import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/services/dogForm.js', import.meta.url), 'utf8');
const { cleanNameInput, cleanDecimalInput } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);

test('dog names keep letters, spaces, apostrophes and hyphens', () => {
  assert.equal(cleanNameInput('Mr. Biscuit 2nd'), 'Mr Biscuit nd');
  assert.equal(cleanNameInput("O'Malley-Jones"), "O'Malley-Jones");
});

test('weights keep digits and only the first decimal point', () => {
  assert.equal(cleanDecimalInput('18.5'), '18.5');
  assert.equal(cleanDecimalInput('1.2.3kg'), '1.23');
  assert.equal(cleanDecimalInput('abc'), '');
});
