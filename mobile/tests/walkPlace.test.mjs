import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const url = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const math = url(await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8'));
const p = await import(url((await readFile(new URL('../src/services/walkPlace.js', import.meta.url), 'utf8')).replace("'./walkMath'", `'${math}'`)));
const location = { latitude: -37.8, longitude: 144.9 };
const response = (properties) => ({ ok: true, json: async () => ({ features: [{ properties }] }) });

test('place names use landmarks/streets/locality, deduplicate labels and reject malformed responses', () => {
  assert.equal(p.placeNameFromResult({ features: [{ properties: { name: 'Royal Park', street: 'Park Street', city: 'Melbourne', state: 'Victoria' } }] }), 'Royal Park, Park Street, Melbourne, Victoria');
  assert.equal(p.placeNameFromResult({ features: [{ properties: { name: 'Melbourne', city: 'Melbourne' } }] }), 'Melbourne');
  assert.equal(p.placeNameFromResult({ features: [{ properties: { housenumber: '2', street: 'Main Street', district: 'Central' } }] }), '2 Main Street, Central');
  assert.equal(p.placeNameFromResult({ features: [] }), null);
  assert.throws(() => p.placeNameFromResult({ broken: true }), /Invalid/);
});

test('valid names are cached and concurrent requests share a bounded reverse-geocode lookup', async () => {
  let count = 0; let requestUrl;
  const lookup = p.createPlaceResolver({ fetcher: async (url) => { count++; requestUrl = url; return response({ name: 'Royal Park' }); } });
  const [a, b] = await Promise.all([lookup(location), lookup(location)]);
  assert.deepEqual(a, { status: 'named', name: 'Royal Park' }); assert.deepEqual(b, a);
  assert.equal(count, 1); await lookup(location); assert.equal(count, 1);
  assert.match(requestUrl, /lat=-37\.8&lon=144\.9&radius=1&limit=1/);
});

test('missing position skips network; only a successful nameless result allows coordinates', async () => {
  let count = 0;
  const lookup = p.createPlaceResolver({ fetcher: async () => { count++; return { ok: true, json: async () => ({ features: [] }) }; } });
  assert.equal((await lookup(null)).status, 'unknown');
  assert.equal((await lookup({ latitude: 200, longitude: 0 })).status, 'unknown'); assert.equal(count, 0);
  assert.equal((await lookup(location)).status, 'unnamed');
  await lookup(location); assert.equal(count, 1);
});

test('network errors and timeouts do not masquerade as nameless places, and retry may recover', async () => {
  let fail = true;
  const lookup = p.createPlaceResolver({ fetcher: async () => { if (fail) throw new Error('offline'); return response({ city: 'Melbourne' }); } });
  assert.equal((await lookup(location)).status, 'error');
  fail = false; assert.equal((await lookup(location)).name, 'Melbourne');
  let signal;
  const timeout = p.createPlaceResolver({ timeoutMs: 5, fetcher: async (_, options) => { signal = options.signal; return new Promise(() => {}); } });
  assert.equal((await timeout(location)).status, 'error'); assert.equal(signal.aborted, true);
  const httpError = p.createPlaceResolver({ fetcher: async () => ({ ok: false }) });
  assert.equal((await httpError(location)).status, 'error');
});
