import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const url = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const math = url(await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8'));
const points = url((await readFile(new URL('../src/services/pointsLedger.js', import.meta.url), 'utf8')).replace("'./walkMath'", `'${math}'`));
const config = url(await readFile(new URL('../src/services/rewardConfig.js', import.meta.url), 'utf8'));
const catalogue = url(await readFile(new URL('../src/services/rewardCatalogue.js', import.meta.url), 'utf8'));
const reward = await import(url((await readFile(new URL('../src/services/rewardLedger.js', import.meta.url), 'utf8'))
  .replace("'./pointsLedger'", `'${points}'`).replace("'./rewardCatalogue'", `'${catalogue}'`).replace("'./rewardConfig'", `'${config}'`)));
const p = await import(points);
const paid = (ledger, request) => reward.createRewardClaim(ledger, request, false);
const initial = () => ({ version: 1, days: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`2026-09-0${i + 1}`, 5000])), entries: [], rewardClaims: [] });
const request = { claimId: 'VTTEST', cafeId: 'paws-and-brew', rewardId: 'coffee', atMs: Date.now() };

test('create charges once, retains exact claim ID, and collection never charges again', () => {
  const original = initial(); const created = paid(original, request);
  assert.equal(p.pointsBalance(original), 320); assert.equal(p.pointsBalance(created.ledger), 20);
  assert.equal(created.claim.claimId, 'VTTEST'); assert.equal(created.claim.status, 'ready');
  assert.equal(paid(created.ledger, request).ledger, created.ledger);
  assert.throws(() => paid(created.ledger, { ...request, rewardId: 'dog-treat' }), /conflict/);
  const collected = reward.collectRewardClaim(created.ledger, 'VTTEST', request.atMs + 1000);
  assert.equal(collected.claim.status, 'collected'); assert.equal(p.pointsBalance(collected.ledger), 20);
  assert.equal(collected.ledger.entries.length, 1);
  assert.equal(reward.collectRewardClaim(collected.ledger, 'VTTEST', request.atMs + 2000).ledger, collected.ledger);
  assert.throws(() => reward.collectRewardClaim(collected.ledger, 'missing', request.atMs), /not found/);
});

test('insufficient balance saves a selected unclaimed reward without charging or mutating source', () => {
  const ledger = { ...initial(), days: {} };
  const pending = paid(ledger, request);
  assert.equal(pending.claim.paymentPending, true);
  assert.equal(pending.claim.status, 'ready');
  assert.equal(pending.ledger.entries.length, 0);
  assert.equal(p.pointsBalance(pending.ledger), 0);
  assert.throws(() => reward.collectRewardClaim(pending.ledger, request.claimId, request.atMs + 1), /Not enough/);
  reward.validateRewardClaims(pending.ledger.rewardClaims);
  assert.deepEqual(p.loadPointsLedger(JSON.stringify(pending.ledger), null), pending.ledger);
  assert.throws(() => paid(initial(), { ...request, rewardId: 'invented' }), /not available/);
  assert.equal(ledger.entries.length, 0); assert.equal(ledger.rewardClaims.length, 0);
});

test('unclaimed means an existing ready claim only; catalogue offers and collected claims never appear', () => {
  const ledger = paid(initial(), request).ledger;
  assert.deepEqual(reward.unclaimedRewards(ledger.rewardClaims).map((c) => c.claimId), [request.claimId]);
  assert.deepEqual(reward.unclaimedRewards([]), []);
  const collected = reward.collectRewardClaim(ledger, 'VTTEST', request.atMs).ledger;
  assert.deepEqual(reward.unclaimedRewards(collected.rewardClaims), []);
  const next = reward.createRewardClaim(collected, { ...request, claimId: 'SECOND', rewardId: 'dog-treat' });
  assert.deepEqual(reward.unclaimedRewards(next.ledger.rewardClaims).map((c) => c.claimId), ['SECOND']);
});

test('legacy claims retain IDs/status without retroactive charges; corrupt legacy data blocks migration', () => {
  const claim = paid(initial(), request).claim;
  const { rewardClaims, ...withoutClaims } = initial();
  const migrated = reward.importRewardClaims(withoutClaims, JSON.stringify([claim]));
  assert.equal(migrated.rewardClaims[0].legacy, true); assert.equal(migrated.rewardClaims[0].claimId, claim.claimId);
  assert.equal(p.pointsBalance(migrated), 320);
  assert.equal(reward.importRewardClaims(migrated, '{broken'), migrated);
  assert.throws(() => reward.importRewardClaims(withoutClaims, '{broken'));
  assert.throws(() => reward.importRewardClaims(withoutClaims, JSON.stringify([claim, claim])), /Invalid/);
});

test('base swipe interaction is preserved with JS animation driver for width and colour', async () => {
  const [base, integrated] = await Promise.all(['RewardClaimScreen', 'IntegratedRewardClaimScreen'].map((name) => readFile(new URL(`../src/screens/${name}.js`, import.meta.url), 'utf8')));
  const swipe = (s) => s.slice(s.indexOf('function SwipeToCollect('), s.indexOf('export default function'));
  const expected = swipe(base).replaceAll('useNativeDriver: true', 'useNativeDriver: false')
    .replace('disabled = false })', "disabled = false, disabledReason = 'Please wait…' })")
    .replace("disabled ? 'Reward already collected'", 'disabled ? disabledReason')
    .replace("{completing ? 'Collecting…' : 'Swipe to collect'}", "{disabled ? disabledReason : completing ? 'Collecting…' : 'Swipe to collect'}")
    .replace('      accessibilityHint=', '      accessibilityState={{ disabled }}\n      accessibilityHint=');
  assert.equal(swipe(integrated), expected);
  assert.doesNotMatch(swipe(integrated), /useNativeDriver: true/);
});

test('test mode redeems with zero balance and persists a clearly marked zero-cost transaction', () => {
  const ledger = { ...initial(), days: {} };
  const created = reward.createRewardClaim(ledger, request);
  assert.equal(created.claim.points, 0); assert.equal(created.claim.cataloguePoints, 300);
  assert.equal(created.claim.testRedemption, true); assert.equal(p.pointsBalance(created.ledger), 0);
  assert.equal(created.ledger.entries[0].cost, 0);
  assert.deepEqual(p.loadPointsLedger(JSON.stringify(created.ledger), null), created.ledger);
  reward.validateRewardClaims(created.ledger.rewardClaims);
  const collected = reward.collectRewardClaim(created.ledger, request.claimId, request.atMs + 1000);
  assert.equal(collected.claim.status, 'collected'); assert.equal(p.pointsBalance(collected.ledger), 0);
  assert.equal(reward.unclaimedRewards(created.ledger.rewardClaims).length, 1);
  assert.equal(reward.unclaimedRewards(collected.ledger.rewardClaims).length, 0);
  assert.throws(() => p.loadPointsLedger(JSON.stringify({ ...ledger, entries: [{ ...created.ledger.entries[0], testRedemption: false }] }), null));
});

test('Unclaimed Rewards entry exists only on History, not the post-walk reward screen', async () => {
  const [history, claim] = await Promise.all(['IntegratedPointsHistoryScreen', 'IntegratedRewardClaimScreen'].map((name) => readFile(new URL(`../src/screens/${name}.js`, import.meta.url), 'utf8')));
  assert.match(history, /selectFilter\('unclaimed'\)/);
  assert.doesNotMatch(history, /navigation.navigate\('Unclaimed Rewards'\)/);
  assert.doesNotMatch(claim, /Unclaimed Rewards/);
  const navigator = await readFile(new URL('../src/navigation/AppNavigator.js', import.meta.url), 'utf8');
  assert.doesNotMatch(navigator, /UnclaimedRewardsScreen|name="Unclaimed Rewards"/);
  assert.doesNotMatch(history, /Not yet redeemed|View reward|available\.map/);
});

test('pending selection later charges once on collection and retains the same claim identity', () => {
  const empty = { ...initial(), days: {} };
  const pending = paid(empty, request);
  assert.equal(paid(pending.ledger, request).ledger, pending.ledger);
  assert.deepEqual(reward.unclaimedRewards(pending.ledger.rewardClaims).map(c => c.claimId), [request.claimId]);
  const funded = { ...pending.ledger, days: initial().days };
  const collected = reward.collectRewardClaim(funded, request.claimId, request.atMs + 1000);
  assert.equal(collected.claim.paymentPending, false);
  assert.equal(collected.claim.status, 'collected');
  assert.equal(p.pointsBalance(collected.ledger), 20);
  assert.equal(collected.ledger.entries.length, 1);
  assert.equal(collected.ledger.entries[0].atMs, request.atMs + 1000);
  assert.equal(reward.collectRewardClaim(collected.ledger, request.claimId, request.atMs + 2000).ledger, collected.ledger);
  assert.equal(funded.entries.length, 0);
  assert.equal(funded.rewardClaims[0].paymentPending, true);
  reward.validateRewardClaims(collected.ledger.rewardClaims);
  assert.throws(() => reward.validateRewardClaims([{ ...pending.claim, status: 'collected', collectedAt: new Date().toISOString() }]), /Invalid/);
});

test('insufficient balance does not block entering selection; pending slider is blocked and remounted on balance/busy changes', async () => {
  const screen = await readFile(new URL('../src/screens/IntegratedRewardClaimScreen.js', import.meta.url), 'utf8');
  assert.match(screen, /disabled=\{!ready \|\| busy\}/);
  assert.doesNotMatch(screen, /disabled=\{!ready \|\| busy \|\|/);
  assert.match(screen, /disabled=\{busy \|\| needsPoints\}/);
  assert.match(screen, /\$\{sliderKey\}:\$\{busy\}:\$\{needsPoints\}/);
  assert.match(screen, /activeClaim.paymentPending && pointsBalance < activeClaim.points/);
  const history = await readFile(new URL('../src/screens/IntegratedPointsHistoryScreen.js', import.meta.url), 'utf8');
  assert.match(history, /c.paymentPending \? 'pending-claim' : 'legacy-claim'/);
  assert.match(history, /'Selected · points not yet charged'/);
});
