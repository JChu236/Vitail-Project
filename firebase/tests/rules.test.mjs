// Runs against the local Firestore emulator: `cd firebase && npm test` (needs Java 11+).
import test, { after, before, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, increment, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const TZ = 600; // Melbourne, UTC+10
let env;

// 'YYYY-MM-DD' in TZ, `back` days ago — the same day keys the rules compute.
const day = (back = 0) => new Date(Date.now() + TZ * 60000 - back * 86400000).toISOString().slice(0, 10);
const walkingPoints = (m) => Math.floor(Math.min(5000, m) * 8 / 1000);
const walkDay = (meters) => ({ meters, sources: { phone: meters }, legacyMeters: 0, goal: { km: 4, at: 0 }, walkingPoints: walkingPoints(meters) });
const summary = (days) => ({
  schemaVersion: 2, goal: { km: 4, at: 0 }, tzOffsetMin: TZ, updatedAt: serverTimestamp(), days,
  totalWalkingPoints: Object.values(days).reduce((sum, d) => sum + d.walkingPoints, 0),
});

const as = (uid) => env.authenticatedContext(uid).firestore();
const path = (uid, ...rest) => ['users', uid, ...rest].join('/');

// Writes as an admin (rules off), to set up existing data.
const seed = (p, data) => env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), p), data));

function awardBatch(db, uid, id, award, walletChange) {
  const batch = writeBatch(db);
  batch.set(doc(db, path(uid, 'awards', id)), { at: serverTimestamp(), tzOffsetMin: TZ, ...award });
  batch.set(doc(db, path(uid, 'walkState', 'wallet')), { lastAward: id, ...walletChange }, { merge: true });
  return batch.commit();
}

const claimDoc = (claimId, cafeId, rewardId, points) => ({
  claimId, cafeId, cafeName: 'Cafe', rewardId, rewardName: 'Reward', points,
  status: 'ready', createdAt: serverTimestamp(), collectedAt: null,
});

function claimBatch(db, uid, claim, walletChange = { spent: increment(claim.points) }) {
  const batch = writeBatch(db);
  batch.set(doc(db, path(uid, 'claims', claim.claimId)), claim);
  batch.set(doc(db, path(uid, 'walkState', 'wallet')), { lastClaim: claim.claimId, ...walletChange }, { merge: true });
  return batch.commit();
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-vitail',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
beforeEach(() => env.clearFirestore());
after(() => env.cleanup());

// ---- Walks ----

test('walks: today and the 2 days before can be saved', async () => {
  const db = as('alice');
  await assertSucceeds(setDoc(doc(db, path('alice', 'walkState', 'summary')), summary({ [day(0)]: walkDay(2600), [day(2)]: walkDay(5000) })));
  await assertSucceeds(setDoc(doc(db, path('alice', 'walkState', 'summary')), summary({ [day(0)]: walkDay(4100), [day(2)]: walkDay(5000) })));
});

test('walks: days older than 2 days or in the future are rejected (phone clock tricks)', async () => {
  const db = as('alice');
  await assertFails(setDoc(doc(db, path('alice', 'walkState', 'summary')), summary({ [day(3)]: walkDay(5000) })));
  await assertFails(setDoc(doc(db, path('alice', 'walkState', 'summary')), summary({ [day(-1)]: walkDay(5000) })));
});

test('walks: old days already saved stay as they are and can be left untouched', async () => {
  await seed(path('alice', 'walkState', 'summary'), { ...summary({ [day(10)]: walkDay(5000) }), updatedAt: new Date() });
  const db = as('alice');
  await assertSucceeds(setDoc(doc(db, path('alice', 'walkState', 'summary')), {
    ...summary({ [day(10)]: walkDay(5000), [day(0)]: walkDay(1000) }), totalWalkingPoints: 40 + 8,
  }));
  await assertFails(setDoc(doc(db, path('alice', 'walkState', 'summary')), {
    ...summary({ [day(10)]: walkDay(4000), [day(0)]: walkDay(1000) }), totalWalkingPoints: 32 + 8,
  }));
});

test('walks: points must match the distance, distance is capped, and the total must add up', async () => {
  const db = as('alice');
  const ref = doc(db, path('alice', 'walkState', 'summary'));
  await assertFails(setDoc(ref, summary({ [day(0)]: { ...walkDay(1000), walkingPoints: 40 } })));
  await assertFails(setDoc(ref, summary({ [day(0)]: walkDay(70000) })));
  await assertFails(setDoc(ref, { ...summary({ [day(0)]: walkDay(1000) }), totalWalkingPoints: 9999 }));
  await assertFails(setDoc(ref, { ...summary({ [day(0)]: walkDay(1000) }), bonus: 500 }));
});

test('walks: nobody can read or write another user\'s walks, and walks can\'t be deleted', async () => {
  await seed(path('alice', 'walkState', 'summary'), { ...summary({}), updatedAt: new Date() });
  await assertFails(getDoc(doc(as('mallory'), path('alice', 'walkState', 'summary'))));
  await assertFails(setDoc(doc(as('mallory'), path('alice', 'walkState', 'summary')), summary({ [day(0)]: walkDay(10) })));
  await assertFails(deleteDoc(doc(as('alice'), path('alice', 'walkState', 'summary'))));
});

// ---- Awards ----

test('awards: the daily goal bonus is +20, once per day, with the wallet updated in the same write', async () => {
  const db = as('alice');
  await assertSucceeds(awardBatch(db, 'alice', `goal:${day(0)}`, { type: 'daily_goal', points: 20, date: day(0) }, { awarded: increment(20) }));
  await assertFails(awardBatch(db, 'alice', `goal:${day(0)}`, { type: 'daily_goal', points: 20, date: day(0) }, { awarded: increment(20) }));
  await assertSucceeds(awardBatch(db, 'alice', `goal:${day(1)}`, { type: 'daily_goal', points: 20, date: day(1) }, { awarded: increment(20) }));
  const wallet = await getDoc(doc(db, path('alice', 'walkState', 'wallet')));
  if (wallet.data().awarded !== 40) throw new Error(`wallet awarded ${wallet.data().awarded}`);
});

test('awards: wrong amounts, old dates, mismatched IDs and client timestamps are rejected', async () => {
  const db = as('alice');
  await assertFails(awardBatch(db, 'alice', `goal:${day(0)}`, { type: 'daily_goal', points: 500, date: day(0) }, { awarded: increment(500) }));
  await assertFails(awardBatch(db, 'alice', `goal:${day(5)}`, { type: 'daily_goal', points: 20, date: day(5) }, { awarded: increment(20) }));
  await assertFails(awardBatch(db, 'alice', 'goal:whatever', { type: 'daily_goal', points: 20, date: day(0) }, { awarded: increment(20) }));
  await assertFails(awardBatch(db, 'alice', `goal:${day(0)}`, { type: 'daily_goal', points: 20, date: day(0), at: new Date(2020, 0, 1) }, { awarded: increment(20) }));
});

test('awards: streak bonuses pay 20 and 100, once per account', async () => {
  const db = as('alice');
  await assertSucceeds(awardBatch(db, 'alice', 'streak:7', { type: 'streak_7', points: 20, date: day(0) }, { awarded: increment(20) }));
  await assertFails(awardBatch(db, 'alice', 'streak:7', { type: 'streak_7', points: 20, date: day(0) }, { awarded: increment(20) }));
  await assertSucceeds(awardBatch(db, 'alice', 'streak:30', { type: 'streak_30', points: 100, date: day(0) }, { awarded: increment(100) }));
});

test('awards: the app can\'t award vet checks, council registration or check-ins itself', async () => {
  const db = as('alice');
  for (const [type, points] of [['vet_check', 200], ['council_registration', 300], ['venue_checkin', 12]]) {
    await assertFails(awardBatch(db, 'alice', type, { type, points, date: day(0) }, { awarded: increment(points) }));
  }
});

test('awards and wallet: neither can change without the other', async () => {
  const db = as('alice');
  await assertFails(setDoc(doc(db, path('alice', 'awards', `goal:${day(0)}`)), { type: 'daily_goal', points: 20, date: day(0), at: serverTimestamp(), tzOffsetMin: TZ }));
  await assertFails(setDoc(doc(db, path('alice', 'walkState', 'wallet')), { awarded: 1000 }));
  await assertFails(awardBatch(db, 'alice', `goal:${day(0)}`, { type: 'daily_goal', points: 20, date: day(0) }, { awarded: increment(120) }));
  await assertSucceeds(awardBatch(db, 'alice', `goal:${day(0)}`, { type: 'daily_goal', points: 20, date: day(0) }, { awarded: increment(20) }));
  await assertFails(deleteDoc(doc(db, path('alice', 'awards', `goal:${day(0)}`))));
  await assertFails(updateDoc(doc(db, path('alice', 'awards', `goal:${day(0)}`)), { points: 2000 }));
});

// ---- Claims ----

async function aliceWithPoints(walkMeters, awarded = 0) {
  await seed(path('alice', 'walkState', 'summary'), { ...summary({}), updatedAt: new Date(), totalWalkingPoints: walkMeters });
  if (awarded) await seed(path('alice', 'walkState', 'wallet'), { awarded, spent: 0 });
}

test('claims: a claim at the right price within the balance succeeds and spends the points', async () => {
  await aliceWithPoints(160, 20);
  const db = as('alice');
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VT1', 'paws-and-brew', 'dog-treat', 180)));
  const wallet = await getDoc(doc(db, path('alice', 'walkState', 'wallet')));
  if (wallet.data().spent !== 180) throw new Error(`spent ${wallet.data().spent}`);
});

test('claims: claims over the balance, at the wrong price or with no matching spend are rejected', async () => {
  await aliceWithPoints(160, 20);
  const db = as('alice');
  await assertFails(claimBatch(db, 'alice', claimDoc('VT1', 'paws-and-brew', 'coffee', 300)));
  await assertFails(claimBatch(db, 'alice', claimDoc('VT2', 'paws-and-brew', 'coffee', 1)));
  await assertFails(claimBatch(db, 'alice', claimDoc('VT3', 'paws-and-brew', 'dog-treat', 180), { spent: increment(0) }));
  await assertFails(setDoc(doc(db, path('alice', 'claims', 'VT4')), claimDoc('VT4', 'paws-and-brew', 'dog-treat', 180)));
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VT5', 'paws-and-brew', 'dog-treat', 180)));
  await assertFails(claimBatch(db, 'alice', claimDoc('VT6', 'corner-cafe', 'cookie', 150)), 'only 0 left after the first claim');
});

test('claims: collecting only goes from ready to collected, once, and claims can\'t be deleted', async () => {
  await aliceWithPoints(400);
  const db = as('alice');
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VT1', 'corner-cafe', 'cookie', 150)));
  const ref = doc(db, path('alice', 'claims', 'VT1'));
  await assertFails(updateDoc(ref, { status: 'collected', collectedAt: serverTimestamp(), points: 1 }));
  await assertSucceeds(updateDoc(ref, { status: 'collected', collectedAt: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'ready', collectedAt: null }));
  await assertFails(deleteDoc(ref));
});

// ---- Old list format ----

test('the old points and claims lists are read-only now', async () => {
  await seed(path('alice', 'walkState', 'points'), { items: [] });
  const db = as('alice');
  await assertSucceeds(getDoc(doc(db, path('alice', 'walkState', 'points'))));
  await assertFails(setDoc(doc(db, path('alice', 'walkState', 'points')), { items: [{ points: 9999 }] }));
  await assertFails(setDoc(doc(db, path('alice', 'walkState', 'claims')), { items: [] }));
});

test('profiles stay private to their owner', async () => {
  await assertSucceeds(setDoc(doc(as('alice'), 'users/alice'), { name: 'Alice' }));
  await assertFails(getDoc(doc(as('mallory'), 'users/alice')));
});

// ---- Account deletion ----

async function aliceWithEverything() {
  const db = as('alice');
  await setDoc(doc(db, 'users/alice'), { name: 'Alice' });
  await setDoc(doc(db, path('alice', 'walkState', 'summary')), summary({ [day(0)]: walkDay(5000) }));
  await awardBatch(db, 'alice', `goal:${day(0)}`, { type: 'daily_goal', points: 20, date: day(0) }, { awarded: increment(20) });
  await seed(path('alice', 'walkState', 'points'), { items: [] });
  return db;
}

test('deletion: nothing can be deleted until the account is marked as being deleted', async () => {
  const db = await aliceWithEverything();
  await assertFails(deleteDoc(doc(db, path('alice', 'walkState', 'wallet'))));
  await assertFails(deleteDoc(doc(db, path('alice', 'awards', `goal:${day(0)}`))));
  await assertFails(deleteDoc(doc(db, 'users/alice')), 'profile goes last, after walks and wallet');
});

test('deletion: once marked, all records can be deleted, then the profile', async () => {
  const db = await aliceWithEverything();
  await assertSucceeds(updateDoc(doc(db, 'users/alice'), { deleting: true }));
  for (const p of [path('alice', 'awards', `goal:${day(0)}`), path('alice', 'walkState', 'summary'), path('alice', 'walkState', 'wallet'), path('alice', 'walkState', 'points')]) {
    await assertSucceeds(deleteDoc(doc(db, p)));
  }
  await assertSucceeds(deleteDoc(doc(db, 'users/alice')));
});

test('deletion: a marked account is frozen and the mark can\'t be removed (no wiping spent points to claim again)', async () => {
  const db = await aliceWithEverything();
  await assertSucceeds(updateDoc(doc(db, 'users/alice'), { deleting: true }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { deleting: false }));
  await assertSucceeds(deleteDoc(doc(db, path('alice', 'walkState', 'wallet'))));
  await assertFails(awardBatch(db, 'alice', 'streak:7', { type: 'streak_7', points: 20, date: day(0) }, { awarded: increment(20) }));
  await assertFails(setDoc(doc(db, path('alice', 'walkState', 'summary')), summary({ [day(0)]: walkDay(5000), [day(1)]: walkDay(5000) })));
  await assertFails(deleteDoc(doc(db, 'users/alice')), 'walks still there');
});

test('deletion: nobody can mark or delete another user\'s account', async () => {
  await aliceWithEverything();
  await assertFails(updateDoc(doc(as('mallory'), 'users/alice'), { deleting: true }));
  await assertFails(deleteDoc(doc(as('mallory'), path('alice', 'walkState', 'summary'))));
});

// ---- Walk records ----

const walkRecord = (startedAt, extra = {}) => ({
  date: new Date(startedAt + TZ * 60000).toISOString().slice(0, 10), startedAt, endedAt: startedAt + 30 * 60000,
  seconds: 1800, meters: 2400.5, steps: 3100, tzOffsetMin: TZ, ...extra,
});

test('walk records: a recent walk can be saved once, and only by its owner', async () => {
  const start = Date.now() - 45 * 60000;
  const ref = doc(as('alice'), path('alice', 'walks', `walk:${start}`));
  await assertSucceeds(setDoc(ref, walkRecord(start)));
  await assertFails(updateDoc(ref, { meters: 50000 }));
  await assertFails(deleteDoc(ref));
  await assertFails(setDoc(doc(as('mallory'), path('alice', 'walks', `walk:${start + 1}`)), walkRecord(start + 1)));
});

test('walk records: old, future, oversized or mislabelled walks are rejected', async () => {
  const db = as('alice');
  const save = (start, extra = {}, id = `walk:${start}`) => setDoc(doc(db, path('alice', 'walks', id)), walkRecord(start, extra));
  const now = Date.now();
  await assertFails(save(now - 5 * 86400000), 'more than 3 days ago');
  await assertFails(save(now - 3600000, { endedAt: now + 3600000 }), 'ends in the future');
  await assertFails(save(now - 3600000, { meters: 70000 }), 'over 60 km');
  await assertFails(save(now - 3600000, {}, 'walk:123'), 'ID does not match start time');
  await assertFails(save(now - 3600000, { points: 40 }), 'extra fields like points');
});
