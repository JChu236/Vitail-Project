import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/referenceCodes.js', import.meta.url), 'utf8');
const { makeReferenceCode, validReferenceCode, CODE_PREFIXES } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);

test('claims, vet check-ups and council registration each have their own prefix', () => {
  assert.deepEqual({ ...CODE_PREFIXES }, { claim: 'VT', vet_check: 'VC', council_registration: 'CR' });
  assert.match(makeReferenceCode('claim'), /^VT[0-9A-Z]{12}$/);
  assert.match(makeReferenceCode('vet_check'), /^VC[0-9A-Z]{12}$/);
  assert.match(makeReferenceCode('council_registration'), /^CR[0-9A-Z]{12}$/);
  assert.throws(() => makeReferenceCode('walk'), /Unknown code kind/);
});

test('codes made at the same moment are still all different (each new code avoids the ones already used)', () => {
  const now = Date.now();
  const used = [];
  for (let i = 0; i < 5000; i += 1) used.push(makeReferenceCode('claim', used, now));
  assert.equal(new Set(used).size, 5000);
});

test('a code already in use is never handed out again', () => {
  let n = 0;
  const sequence = [0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
  const random = () => sequence[n++ % sequence.length];
  const first = makeReferenceCode('claim', [], 1761090000000, random);
  n = 0;
  const second = makeReferenceCode('claim', [first], 1761090000000, random);
  assert.notEqual(first, second);
});

test('random part avoids look-alike characters 0, O, 1 and I', () => {
  for (let i = 0; i < 500; i += 1) assert.doesNotMatch(makeReferenceCode('claim').slice(8), /[01OI]/);
});

test('only well-formed codes are valid', () => {
  assert.equal(validReferenceCode('VT8K2M4QX7P3A1'), true);
  assert.equal(validReferenceCode('VC8K2M4QX7P3A1'), true);
  for (const bad of ['', 'VT123', 'XX8K2M4QX7P3A1', 'vt8k2m4qx7p3a1', 'VT8K2M4QX7P3A1X', null])
    assert.equal(validReferenceCode(bad), false, String(bad));
});
