import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Runs src/services/deviceStorage.js against a pretend phone storage that can
// be made to fail.
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
globalThis.__fakeStorage = { items: new Map(), broken: false };
const fake = `const s = globalThis.__fakeStorage;
const check = () => { if (s.broken) throw new Error('storage broken'); };
export default {
  getItem: async (k) => { check(); return s.items.has(k) ? s.items.get(k) : null; },
  setItem: async (k, v) => { check(); s.items.set(k, v); },
  removeItem: async (k) => { check(); s.items.delete(k); },
  multiRemove: async (ks) => { check(); ks.forEach((k) => s.items.delete(k)); },
  getAllKeys: async () => { check(); return [...s.items.keys()]; },
};`;
const source = (await readFile(new URL('../src/services/deviceStorage.js', import.meta.url), 'utf8')).replace(
  "'@react-native-async-storage/async-storage'",
  JSON.stringify(toUrl(fake)),
);
const { readLocal, readLocalJson, saveLocal, saveLocalJson, removeLocal, localKeys } = await import(toUrl(source));
const storage = globalThis.__fakeStorage;

test('saves, reads and removes values on the phone', async () => {
  storage.broken = false;
  storage.items.clear();
  await saveLocal('a', '1');
  await saveLocalJson('b', { walks: 2 });
  assert.equal(await readLocal('a'), '1');
  assert.deepEqual(await readLocalJson('b', null), { walks: 2 });
  assert.deepEqual((await localKeys()).sort(), ['a', 'b']);
  await removeLocal('a');
  await removeLocal(['b']);
  assert.deepEqual(await localKeys(), []);
});

test('missing or unreadable JSON gives the fallback', async () => {
  storage.broken = false;
  storage.items.clear();
  assert.deepEqual(await readLocalJson('missing', { empty: true }), { empty: true });
  storage.items.set('bad', '{not json');
  assert.equal(await readLocalJson('bad', 'fallback'), 'fallback');
});

test('when phone storage fails, nothing throws and reads fall back', async () => {
  storage.broken = true;
  await saveLocal('a', '1');
  await saveLocalJson('b', {});
  await removeLocal('a');
  await removeLocal(['a', 'b']);
  assert.equal(await readLocal('a'), null);
  assert.deepEqual(await readLocalJson('b', []), []);
  assert.deepEqual(await localKeys(), []);
  storage.broken = false;
});
