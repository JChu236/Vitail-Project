import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const url = (s) => `data:text/javascript;base64,${Buffer.from(s).toString('base64')}`;
const math = url(await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8'));
const source = (await readFile(new URL('../src/services/pointsLedger.js', import.meta.url), 'utf8')).replace("from './walkMath'", `from '${math}'`);
const p = await import(url(source));

test('deleting a walk preserves earned points, spending and original data; claims cannot be deleted', () => {
  let ledger = p.loadPointsLedger(null, JSON.stringify({ '2026-10-01': 5000 }));
  ledger = p.recordWalk(ledger, { id: 'walk-delete', startedAt: 100, endedAt: 200, session: { seconds: 10, meters: 1000, path: [] }, points: 8 });
  ledger = p.recordClaim(ledger, { id: 'claim-keep', atMs: 300, merchant: 'Test', item: 'Coffee', cost: 8 });
  const next = p.removeWalkRecord(ledger, 'walk-delete');
  assert.equal(ledger.entries.length, 2);
  assert.deepEqual(next.entries.map((entry) => entry.id), ['walk-delete', 'claim-keep']);
  assert.deepEqual(next.entries[0], { id: 'walk-delete', type: 'walk', atMs: 200, points: 8, detailsDeleted: true });
  for (const key of ['startedAt', 'endedAt', 'seconds', 'meters', 'location']) assert.equal(key in next.entries[0], false);
  assert.equal(next.days, ledger.days);
  assert.equal(p.pointsBalance(next), p.pointsBalance(ledger));
  assert.equal(p.totalEarned(next.days), 40);
  assert.equal(p.removeWalkRecord(next, 'walk-delete'), next);
  assert.throws(() => p.removeWalkRecord(next, 'claim-keep'), /cannot be deleted/);
  assert.throws(() => p.removeWalkRecord(next, ''), /Invalid/);
  assert.deepEqual(p.loadPointsLedger(JSON.stringify(next), null), next);
  assert.equal(p.recordWalk(next, { id: 'walk-delete' }), next, 'replayed completion must not restore deleted details');
  for (const bad of [{ ...next.entries[0], points: -1 }, { ...next.entries[0], location: null }]) {
    assert.throws(() => p.loadPointsLedger(JSON.stringify({ ...next, entries: [bad] }), null), /Invalid retained/);
  }
});

test('legacy totals seed balance without fabricated walk entries; ledger wins over legacy', () => {
  const legacy = JSON.stringify({ '2026-10-01': 5000 });
  const ledger = p.loadPointsLedger(null, legacy);
  assert.equal(p.pointsBalance(ledger), 40); assert.deepEqual(ledger.entries, []);
  assert.deepEqual(p.loadPointsLedger(JSON.stringify(ledger), '{corrupt'), ledger);
  assert.throws(() => p.loadPointsLedger('', legacy));
  assert.throws(() => p.loadPointsLedger('{corrupt', legacy));
  assert.throws(() => p.loadPointsLedger(JSON.stringify({ ...ledger, version: 99 }), legacy));
});

test('claim cost validation, overspending and duplicate identity conflicts protect balance', () => {
  const ledger = p.loadPointsLedger(null, JSON.stringify({ '2026-10-01': 5000 }));
  const claim = { id: 'c1', atMs: Date.now(), merchant: 'Merchant', item: 'Coffee', cost: 8 };
  const next = p.recordClaim(ledger, claim);
  assert.equal(p.pointsBalance(next), 32); assert.equal(p.pointsBalance(ledger), 40);
  assert.equal(p.recordClaim(next, claim), next);
  assert.throws(() => p.recordClaim(next, { ...claim, item: 'Other' }), /conflict/);
  for (const cost of [0, -8, 1.5, 41, NaN]) assert.throws(() => p.recordClaim(ledger, { ...claim, cost }));
});

test('zero-point walks still get real timestamps and unknown locations, without mutating source', () => {
  const ledger = p.loadPointsLedger(null, null);
  const next = p.recordWalk(ledger, { id: 'w1', startedAt: 100, endedAt: 200,
    session: { seconds: 0, meters: 0, path: [] }, points: 0 });
  assert.equal(next.entries[0].location, null); assert.equal(next.entries[0].points, 0);
  assert.equal(p.locationLabel(null), 'Location unknown'); assert.equal(ledger.entries.length, 0);
  assert.match(p.formatHistoryTime(new Date(2026, 9, 7, 10, 1, 2).getTime()), /2026-10-07 10:01:02/);
});

test('Home opens history, history renders complete walks and claims, and reward confirmation is wired', async () => {
  const [home, screen, reward, nav] = await Promise.all(['MainScreen', 'IntegratedPointsHistoryScreen', 'IntegratedRewardClaimScreen', '../navigation/AppNavigator'].map((name) =>
    readFile(new URL(`../src/screens/${name}.js`, import.meta.url), 'utf8')));
  assert.match(home, /navigation.navigate\('Points History'\)/);
  assert.match(home, /pointsBalance: totalPoints/);
  const detail = await readFile(new URL('../src/screens/WalkDetailsScreen.js', import.meta.url), 'utf8');
  for (const field of ['startedAt', 'endedAt', 'seconds', 'location', 'meters']) assert.ok(detail.includes(`item.${field}`));
  for (const field of ['merchant', 'item', 'cost']) assert.ok(screen.includes(`item.${field}`));
  assert.doesNotMatch(screen, /item\.startedAt|item\.endedAt|item\.seconds|item\.meters|item\.location/);
  assert.match(screen, /navigation.navigate\('WalkDetails', \{ walkId: item.id \}\)/);
  assert.match(reward, /await createClaim/);
  assert.match(nav, /name="Points History"/);
});
