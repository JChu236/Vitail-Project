import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/services/emailCheck.js', import.meta.url), 'utf8');
const { isValidEmail } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('accepts normal email addresses', () => {
  for (const email of [
    'jo@gmail.com',
    'jo.smith@student.unimelb.edu.au',
    'jo+walks@example.co',
    'J_O-1@my-domain.org',
    '  jo@gmail.com  ',
  ]) {
    assert.equal(isValidEmail(email), true, email);
  }
});

test('rejects malformed email addresses', () => {
  for (const email of [
    '',
    'jo',
    'jo@',
    '@gmail.com',
    'jo@gmail',
    'jo@@gmail.com',
    'jo@gm@il.com',
    'jo gmail@x.com',
    'jo@gmail..com',
    'jo@.gmail.com',
    'jo@gmail.com.',
    '.jo@gmail.com',
    'jo.@gmail.com',
    'jo..s@gmail.com',
    'jo@-gmail.com',
    'jo@gmail.c',
    'jo@gmail.c0m',
    null,
  ]) {
    assert.equal(isValidEmail(email), false, String(email));
  }
});
