import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/microchip.js', import.meta.url), 'utf8');
const { normalizeMicrochip, validMicrochip, formatMicrochip, microchipStatusLabel, rewardsUnlocked } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);

test('microchip numbers are exactly 15 digits; spaces and dashes are fine', () => {
  for (const ok of ['985141000123456', '985 141 000 123 456', '985-141-000-123-456'])
    assert.equal(validMicrochip(ok), true, ok);
  for (const bad of ['', '98514100012345', '9851410001234567', '98514100012345A', 'ABC141000123456', null])
    assert.equal(validMicrochip(bad), false, String(bad));
});

test('normalised to digits and shown in groups of three', () => {
  assert.equal(normalizeMicrochip(' 985-141 000 123456 '), '985141000123456');
  assert.equal(formatMicrochip('985141000123456'), '985 141 000 123 456');
  assert.equal(formatMicrochip('98514'), '985 14');
});

test('rewards unlock only once the microchip is confirmed', () => {
  assert.equal(rewardsUnlocked({ status: 'verified' }), true);
  for (const status of ['pending', 'rejected', 'none', 'loading', undefined])
    assert.equal(rewardsUnlocked({ status }), false, String(status));
  assert.equal(rewardsUnlocked(null), false);
});

test('status labels', () => {
  assert.equal(microchipStatusLabel('pending'), 'Pending');
  assert.equal(microchipStatusLabel('verified'), 'Confirmed');
  assert.equal(microchipStatusLabel('rejected'), 'Not confirmed');
  assert.equal(microchipStatusLabel(undefined), 'Not added');
});
