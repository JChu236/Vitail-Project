// Runs against the local Firestore emulator: `cd firebase && npm test` (needs Java 11+).
import test, { after, before, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, deleteDoc, doc, getDoc, increment, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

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

// The cafes the claim tests use, as saved in cafes/ (the app's list is mobile/src/data/cafes.json).
const CAFES = {
  'paws-and-brew': { name: 'Cafe1', latitude: -37.7983, longitude: 144.961, active: true, rewards: {
    coffee: { name: 'Regular Coffee', points: 300 }, 'dog-treat': { name: 'Dog Treat', points: 180 } } },
  'corner-cafe': { name: 'Cafe3', latitude: -37.8045, longitude: 144.9631, active: true, rewards: {
    latte: { name: 'Latte', points: 350 }, cookie: { name: 'Cookie', points: 150 } } },
  'bistro': { name: 'Bistro', type: 'restaurant', latitude: -37.8, longitude: 144.962, active: true, rewards: {
    chips: { name: 'Chips', points: 250 } } },
  'closed-cafe': { name: 'Old Cafe', latitude: -37.8, longitude: 144.96, active: false, rewards: {
    tea: { name: 'Tea', points: 100 } } },
};
const seedCafes = () => Promise.all(Object.entries(CAFES).map(([id, cafe]) => seed(`cafes/${id}`, cafe)));

// Check-in places (the app's list is mobile/src/data/places.json).
const PLACES = {
  'dog-park-a': { name: 'Dog Park A', type: 'dog_park', latitude: -37.799, longitude: 144.961, radius: 150, alwaysOpen: true, active: true },
  'cafe-a': { name: 'Cafe A', type: 'cafe', latitude: -37.7983, longitude: 144.9612, radius: 50, active: true },
  'restaurant-a': { name: 'Restaurant A', type: 'restaurant', latitude: -37.7985, longitude: 144.9608, radius: 60, active: true },
  'gone-park': { name: 'Gone', type: 'dog_park', latitude: -37.8, longitude: 144.96, radius: 100, active: false },
};
const seedPlaces = () => Promise.all(Object.entries(PLACES).map(([id, place]) => seed(`places/${id}`, place)));

// Names default to the ones listed for that cafe and reward.
const claimDoc = (claimId, cafeId, rewardId, points, names = {}) => ({
  claimId, cafeId, cafeName: names.cafeName ?? CAFES[cafeId]?.name ?? 'Cafe', rewardId,
  rewardName: names.rewardName ?? CAFES[cafeId]?.rewards[rewardId]?.name ?? 'Reward', points,
  status: 'ready', createdAt: serverTimestamp(), collectedAt: null,
});

function claimBatch(db, uid, claim, walletChange = { spent: increment(claim.points) }, code = { kind: 'claim', uid, createdAt: serverTimestamp() }) {
  const batch = writeBatch(db);
  batch.set(doc(db, path(uid, 'claims', claim.claimId)), claim);
  if (code) batch.set(doc(db, 'codes', claim.claimId), code);
  batch.set(doc(db, path(uid, 'walkState', 'wallet')), { lastClaim: claim.claimId, ...walletChange }, { merge: true });
  return batch.commit();
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-vitail',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedCafes();
  await seedPlaces();
});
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

// ---- Check-ins (vet check / council registration) ----

const checkinDoc = (type, reference, extra = {}) => ({ type, reference, status: 'pending', submittedAt: serverTimestamp(), tzOffsetMin: TZ, ...extra });
const vetId = 'VCTESTVET00001';
const councilId = 'CRTESTCNCL0001';

// A check-in and its reference code, in one write (as the app sends them).
function checkinBatch(db, uid, id, data, code = { kind: 'checkin', uid, createdAt: serverTimestamp() }) {
  const batch = writeBatch(db);
  batch.set(doc(db, path(uid, 'checkins', id)), { code: id, ...data });
  if (code) batch.set(doc(db, 'codes', id), code);
  return batch.commit();
}

test('check-ins: a user can send a pending check-in with a reference number and its own code, once', async () => {
  const db = as('alice');
  await assertSucceeds(checkinBatch(db, 'alice', vetId, checkinDoc('vet_check', 'INV-20491')));
  await assertSucceeds(checkinBatch(db, 'alice', councilId, checkinDoc('council_registration', 'MEL 2026/1183')));
  await assertFails(updateDoc(doc(db, path('alice', 'checkins', vetId)), { status: 'approved' }), 'users can\'t approve their own');
  await assertFails(updateDoc(doc(db, path('alice', 'checkins', vetId)), { reference: 'OTHER-1' }));
  await assertFails(deleteDoc(doc(db, path('alice', 'checkins', vetId))));
  const other = await as('bob');
  await assertFails(getDoc(doc(other, path('alice', 'checkins', vetId))));
  await assertFails(checkinBatch(other, 'alice', 'VCTESTVET00002', checkinDoc('vet_check', 'INV-1')));
});

test('check-ins: already-approved, odd types, bad references and bad codes are rejected', async () => {
  const db = as('alice');
  await assertFails(checkinBatch(db, 'alice', vetId, checkinDoc('vet_check', 'INV-1', { status: 'approved' })));
  await assertFails(checkinBatch(db, 'alice', vetId, checkinDoc('venue_checkin', 'INV-1')));
  for (const reference of ['', 'ab', 'x'.repeat(41), '<script>', ' INV-1']) {
    await assertFails(checkinBatch(db, 'alice', vetId, checkinDoc('vet_check', reference)), `reference "${reference}"`);
  }
  await assertFails(checkinBatch(db, 'alice', 'anything', checkinDoc('vet_check', 'INV-1')));
  await assertFails(checkinBatch(db, 'alice', councilId, checkinDoc('vet_check', 'INV-1')), 'CR code on a vet check-in');
  await assertFails(checkinBatch(db, 'alice', vetId, checkinDoc('vet_check', 'INV-1', { submittedAt: new Date() })));
  await assertFails(checkinBatch(db, 'alice', vetId, checkinDoc('vet_check', 'INV-1', { points: 200 })));
  await assertFails(checkinBatch(db, 'alice', vetId, checkinDoc('vet_check', 'INV-1', { code: 'VCOTHERCODE001' })), 'code field must match');
});

// ---- Microchip verification ----

const CHIP = '985141000123456';
function sendChip(db, uid, number, { register = true, release = null, status = 'pending' } = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, path(uid, 'verification', 'microchip')), { number, status, submittedAt: serverTimestamp() });
  if (register) batch.set(doc(db, 'microchips', number), { uid, createdAt: serverTimestamp() });
  if (release) batch.delete(doc(db, 'microchips', release));
  return batch.commit();
}

test('microchip: a 15-digit number can be sent for confirmation, registered to the account', async () => {
  const db = as('alice');
  await assertSucceeds(sendChip(db, 'alice', CHIP));
  const saved = await getDoc(doc(db, path('alice', 'verification', 'microchip')));
  if (saved.data().status !== 'pending') throw new Error('should be pending');
  await assertFails(getDoc(doc(as('bob'), path('alice', 'verification', 'microchip'))));
});

test('microchip: users can\'t confirm their own, and bad numbers are rejected', async () => {
  const db = as('alice');
  await assertFails(sendChip(db, 'alice', CHIP, { status: 'verified' }));
  for (const number of ['98514100012345', '9851410001234567', '98514100012345A']) {
    await assertFails(sendChip(db, 'alice', number), number);
  }
  await assertFails(sendChip(db, 'alice', CHIP, { register: false }), 'must be registered to the account');
  await assertSucceeds(sendChip(db, 'alice', CHIP));
  await assertFails(updateDoc(doc(db, path('alice', 'verification', 'microchip')), { status: 'verified' }));
  await assertFails(sendChip(db, 'alice', CHIP, { register: false }), 'can\'t re-send while waiting');
});

test('microchip: the same chip can\'t be registered to two accounts', async () => {
  await assertSucceeds(sendChip(as('alice'), 'alice', CHIP));
  await assertFails(sendChip(as('bob'), 'bob', CHIP));
  await assertFails(deleteDoc(doc(as('bob'), 'microchips', CHIP)), 'can\'t free someone else\'s chip');
  await assertFails(deleteDoc(doc(as('alice'), 'microchips', CHIP)), 'can\'t free the chip still in use');
});

test('microchip: before it\'s confirmed, a new number can be sent; the old one is freed', async () => {
  const db = as('alice');
  await assertSucceeds(sendChip(db, 'alice', CHIP));
  await assertSucceeds(sendChip(db, 'alice', '985141000999999', { release: CHIP }));
  const saved = await getDoc(doc(db, path('alice', 'verification', 'microchip')));
  if (saved.data().status !== 'pending' || saved.data().number !== '985141000999999') throw new Error('new form should be pending');
  await assertSucceeds(sendChip(as('bob'), 'bob', CHIP), 'the old number is free again');
});

test('microchip: a pending number can be removed before it\'s confirmed, freeing the ID', async () => {
  const db = as('alice');
  await assertSucceeds(sendChip(db, 'alice', CHIP));
  await assertFails(deleteDoc(doc(db, path('alice', 'verification', 'microchip'))), 'must free the ID in the same write');
  const remove = writeBatch(db);
  remove.delete(doc(db, path('alice', 'verification', 'microchip')));
  remove.delete(doc(db, 'microchips', CHIP));
  await assertSucceeds(remove.commit());
  await assertSucceeds(sendChip(as('bob'), 'bob', CHIP), 'the ID is free for others');
});

test('microchip: once confirmed it\'s locked and can\'t be changed or re-sent', async () => {
  await verifiedChip('alice', CHIP);
  const db = as('alice');
  await assertFails(sendChip(db, 'alice', '985141000999999', { release: CHIP }), 'new number');
  await assertFails(sendChip(db, 'alice', CHIP, { register: false }), 'same number again');
  await assertFails(deleteDoc(doc(db, 'microchips', CHIP)), 'can\'t free a confirmed chip');
  await assertFails(deleteDoc(doc(db, path('alice', 'verification', 'microchip'))));
  const remove = writeBatch(db);
  remove.delete(doc(db, path('alice', 'verification', 'microchip')));
  remove.delete(doc(db, 'microchips', CHIP));
  await assertFails(remove.commit(), 'a confirmed ID can\'t be removed either');
});

test('microchip: after a rejection the same number can be sent again', async () => {
  await seed(path('alice', 'verification', 'microchip'), { number: CHIP, status: 'rejected', submittedAt: new Date() });
  await seed(`microchips/${CHIP}`, { uid: 'alice', createdAt: new Date() });
  await assertSucceeds(sendChip(as('alice'), 'alice', CHIP, { register: false }));
});

test('microchip: rewards can only be claimed once it\'s confirmed', async () => {
  await aliceWithPoints(400, 0, 'none');
  const db = as('alice');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTNOCHIP000001', 'paws-and-brew', 'dog-treat', 180)), 'no microchip');
  await assertSucceeds(sendChip(db, 'alice', CHIP));
  await assertFails(claimBatch(db, 'alice', claimDoc('VTNOCHIP000001', 'paws-and-brew', 'dog-treat', 180)), 'still waiting');
  await seed(path('alice', 'verification', 'microchip'), { number: CHIP, status: 'rejected', submittedAt: new Date() });
  await assertFails(claimBatch(db, 'alice', claimDoc('VTNOCHIP000001', 'paws-and-brew', 'dog-treat', 180)), 'rejected');
  await seed(path('alice', 'verification', 'microchip'), { number: CHIP, status: 'verified', submittedAt: new Date() });
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VTNOCHIP000001', 'paws-and-brew', 'dog-treat', 180)));
});

// ---- Reference codes ----

test('codes: every claim and check-in must register its code in the same write', async () => {
  await aliceWithPoints(400);
  const db = as('alice');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTNOCODE000001', 'paws-and-brew', 'dog-treat', 180), undefined, null), 'claim without code');
  await assertFails(checkinBatch(db, 'alice', vetId, checkinDoc('vet_check', 'INV-1'), null), 'check-in without code');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTNOCODE000001', 'paws-and-brew', 'dog-treat', 180), undefined, { kind: 'claim', uid: 'bob', createdAt: serverTimestamp() }), 'code for someone else');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTNOCODE000001', 'paws-and-brew', 'dog-treat', 180), undefined, { kind: 'checkin', uid: 'alice', createdAt: serverTimestamp() }), 'wrong kind');
  await assertFails(setDoc(doc(db, 'codes', 'VTLONELYCODE01'), { kind: 'claim', uid: 'alice', createdAt: serverTimestamp() }), 'code with no claim');
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VTUNIQUE000001', 'paws-and-brew', 'dog-treat', 180)));
});

test('codes: a code can\'t be used twice, by the same user or anyone else', async () => {
  await aliceWithPoints(400);
  await seed(path('bob', 'walkState', 'summary'), { ...summary({}), updatedAt: new Date(), totalWalkingPoints: 400 });
  await verifiedChip('bob', '985141000000002');
  const alice = as('alice');
  const bob = as('bob');
  await assertSucceeds(claimBatch(alice, 'alice', claimDoc('VTSAMECODE0001', 'paws-and-brew', 'dog-treat', 180)));
  await assertFails(claimBatch(bob, 'bob', claimDoc('VTSAMECODE0001', 'paws-and-brew', 'dog-treat', 180)), 'bob reusing alice\'s code');
  await assertSucceeds(checkinBatch(alice, 'alice', vetId, checkinDoc('vet_check', 'INV-1')));
  await assertFails(checkinBatch(bob, 'bob', vetId, checkinDoc('vet_check', 'INV-2')), 'check-in code reused');
  await assertFails(updateDoc(doc(alice, 'codes', 'VTSAMECODE0001'), { uid: 'bob' }), 'codes can\'t change');
  await assertFails(deleteDoc(doc(alice, 'codes', 'VTSAMECODE0001')), 'codes can\'t be deleted');
});

test('codes: owners can look up their own codes; others only see whether a code is taken', async () => {
  await aliceWithPoints(400);
  await assertSucceeds(claimBatch(as('alice'), 'alice', claimDoc('VTLOOKUP000001', 'paws-and-brew', 'dog-treat', 180)));
  const mine = await getDoc(doc(as('alice'), 'codes', 'VTLOOKUP000001'));
  if (mine.data().uid !== 'alice' || mine.data().kind !== 'claim') throw new Error('owner lookup');
  await assertFails(getDoc(doc(as('bob'), 'codes', 'VTLOOKUP000001')));
  await assertSucceeds(getDoc(doc(as('bob'), 'codes', 'VTFREECODE0001')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'codes', 'VTFREECODE0001')));
});

test('check-ins: points are only awarded for an approved check-in, at its amount, once', async () => {
  const db = as('alice');
  const vetAward = { type: 'vet_check', points: 200, date: day(0), checkinId: vetId };
  await seed(path('alice', 'checkins', vetId), { type: 'vet_check', reference: 'INV-20491', status: 'pending', submittedAt: new Date(), tzOffsetMin: TZ });
  await assertFails(awardBatch(db, 'alice', `checkin:${vetId}`, vetAward, { awarded: increment(200) }), 'still pending');
  await seed(path('alice', 'checkins', vetId), { type: 'vet_check', reference: 'INV-20491', status: 'rejected', submittedAt: new Date(), tzOffsetMin: TZ });
  await assertFails(awardBatch(db, 'alice', `checkin:${vetId}`, vetAward, { awarded: increment(200) }), 'rejected');
  await seed(path('alice', 'checkins', vetId), { type: 'vet_check', reference: 'INV-20491', status: 'approved', submittedAt: new Date(), tzOffsetMin: TZ });
  await assertFails(awardBatch(db, 'alice', `checkin:${vetId}`, { ...vetAward, points: 300 }, { awarded: increment(300) }), 'wrong amount');
  await assertFails(awardBatch(db, 'alice', `checkin:${vetId}`, { ...vetAward, type: 'council_registration', points: 300 }, { awarded: increment(300) }), 'wrong type');
  await assertFails(awardBatch(db, 'alice', 'checkin:other', vetAward, { awarded: increment(200) }), 'ID must match the check-in');
  await assertSucceeds(awardBatch(db, 'alice', `checkin:${vetId}`, vetAward, { awarded: increment(200) }));
  await assertFails(awardBatch(db, 'alice', `checkin:${vetId}`, vetAward, { awarded: increment(200) }), 'only once');
  await assertFails(awardBatch(db, 'alice', `goal:${day(0)}`, { type: 'daily_goal', points: 20, date: day(0), checkinId: vetId }, { awarded: increment(20) }));
});

test('check-ins: council points carry the registration number from the approved check-in', async () => {
  const db = as('alice');
  await seed(path('alice', 'checkins', councilId), { type: 'council_registration', reference: 'MEL-1183', status: 'approved', submittedAt: new Date(), tzOffsetMin: TZ });
  const award = { type: 'council_registration', points: 300, date: day(0), checkinId: councilId };
  await assertFails(awardBatch(db, 'alice', `checkin:${councilId}`, { ...award, cycleId: 'OTHER' }, { awarded: increment(300) }));
  await assertSucceeds(awardBatch(db, 'alice', `checkin:${councilId}`, { ...award, cycleId: 'MEL-1183' }, { awarded: increment(300) }));
});

test('check-ins: another user\'s approved check-in can\'t be used', async () => {
  await seed(path('bob', 'checkins', vetId), { type: 'vet_check', reference: 'INV-1', status: 'approved', submittedAt: new Date(), tzOffsetMin: TZ });
  const db = as('alice');
  await assertFails(awardBatch(db, 'alice', `checkin:${vetId}`, { type: 'vet_check', points: 200, date: day(0), checkinId: vetId }, { awarded: increment(200) }));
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

// A confirmed microchip (set by the team in the console), needed to claim rewards.
const verifiedChip = (uid, number) => Promise.all([
  seed(path(uid, 'verification', 'microchip'), { number, status: 'verified', submittedAt: new Date() }),
  seed(`microchips/${number}`, { uid, createdAt: new Date() }),
]);

async function aliceWithPoints(walkMeters, awarded = 0, chip = 'verified') {
  await seed(path('alice', 'walkState', 'summary'), { ...summary({}), updatedAt: new Date(), totalWalkingPoints: walkMeters });
  if (awarded) await seed(path('alice', 'walkState', 'wallet'), { awarded, spent: 0 });
  if (chip === 'verified') await verifiedChip('alice', '985141000000001');
}

test('claims: a claim at the right price within the balance succeeds and spends the points', async () => {
  await aliceWithPoints(160, 20);
  const db = as('alice');
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VTTESTCLAIM001', 'paws-and-brew', 'dog-treat', 180)));
  const wallet = await getDoc(doc(db, path('alice', 'walkState', 'wallet')));
  if (wallet.data().spent !== 180) throw new Error(`spent ${wallet.data().spent}`);
});

test('claims: claims over the balance, at the wrong price or with no matching spend are rejected', async () => {
  await aliceWithPoints(160, 20);
  const db = as('alice');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTTESTCLAIM001', 'paws-and-brew', 'coffee', 300)));
  await assertFails(claimBatch(db, 'alice', claimDoc('VTTESTCLAIM002', 'paws-and-brew', 'coffee', 1)));
  await assertFails(claimBatch(db, 'alice', claimDoc('VTTESTCLAIM003', 'paws-and-brew', 'dog-treat', 180), { spent: increment(0) }));
  await assertFails(setDoc(doc(db, path('alice', 'claims', 'VTTESTCLAIM004')), claimDoc('VTTESTCLAIM004', 'paws-and-brew', 'dog-treat', 180)));
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VTTESTCLAIM005', 'paws-and-brew', 'dog-treat', 180)));
  await assertFails(claimBatch(db, 'alice', claimDoc('VTTESTCLAIM006', 'corner-cafe', 'cookie', 150)), 'only 0 left after the first claim');
});

test('claims: collecting only goes from ready to collected, once, and claims can\'t be deleted', async () => {
  await aliceWithPoints(400);
  const db = as('alice');
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VTTESTCLAIM001', 'corner-cafe', 'cookie', 150)));
  const ref = doc(db, path('alice', 'claims', 'VTTESTCLAIM001'));
  await assertFails(updateDoc(ref, { status: 'collected', collectedAt: serverTimestamp(), points: 1 }));
  await assertSucceeds(updateDoc(ref, { status: 'collected', collectedAt: serverTimestamp() }));
  await assertFails(updateDoc(ref, { status: 'ready', collectedAt: null }));
  await assertFails(deleteDoc(ref));
});

test('cafes: everyone can read the cafe list, signed in or not', async () => {
  await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'cafes', 'paws-and-brew')));
  await assertSucceeds(getDoc(doc(as('alice'), 'cafes', 'paws-and-brew')));
});

test('cafes: the app can\'t add, change or remove cafes or their rewards', async () => {
  const db = as('alice');
  await assertFails(setDoc(doc(db, 'cafes', 'my-cafe'), { name: 'Mine', latitude: 0, longitude: 0, rewards: { a: { name: 'A', points: 1 } } }));
  await assertFails(updateDoc(doc(db, 'cafes', 'paws-and-brew'), { 'rewards.coffee.points': 1 }));
  await assertFails(deleteDoc(doc(db, 'cafes', 'paws-and-brew')));
  await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'cafes', 'x'), { name: 'X' }));
});

test('claims: the reward, price and names must match the cafe in cafes/', async () => {
  await aliceWithPoints(5000, 1000);
  const db = as('alice');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTCAFE00000001', 'no-such-cafe', 'coffee', 300)), 'unknown cafe');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTCAFE00000002', 'paws-and-brew', 'latte', 350, { rewardName: 'Latte' })), 'reward from another cafe');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTCAFE00000003', 'paws-and-brew', 'dog-treat', 180, { rewardName: 'Regular Coffee' })), 'cheap reward under a dearer name');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTCAFE00000004', 'paws-and-brew', 'dog-treat', 180, { cafeName: 'Cafe3' })), 'wrong cafe name');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTCAFE00000005', 'closed-cafe', 'tea', 100)), 'cafe no longer active');
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VTCAFE00000006', 'paws-and-brew', 'coffee', 300)));
});

test('claims: rewards and prices the team changes in cafes/ apply straight away', async () => {
  await aliceWithPoints(5000, 1000);
  await seed('cafes/paws-and-brew', { ...CAFES['paws-and-brew'], rewards: { ...CAFES['paws-and-brew'].rewards,
    coffee: { name: 'Regular Coffee', points: 250 }, scone: { name: 'Scone', points: 120 } } });
  const db = as('alice');
  await assertFails(claimBatch(db, 'alice', claimDoc('VTCAFE00000011', 'paws-and-brew', 'coffee', 300)), 'old price');
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VTCAFE00000012', 'paws-and-brew', 'coffee', 250)));
  await assertSucceeds(claimBatch(db, 'alice', claimDoc('VTCAFE00000013', 'paws-and-brew', 'scone', 120, { rewardName: 'Scone' })));
});


// ---- Places and check-ins ----

const minutesAgo = (m) => Timestamp.fromMillis(Date.now() - m * 60000);
const arrived = (uid, placeId, m) => seed(path(uid, 'visits', placeId), { startedAt: minutesAgo(m) });
const placeAward = (placeId, extra = {}) => ({ type: 'venue_checkin', points: 12, date: day(0), venueId: placeId, ...extra });
const checkIn = (db, uid, placeId, extra = {}, id = `venue:${day(0)}`) => awardBatch(db, uid, id, placeAward(placeId, extra), { awarded: increment(12) });

test('places: everyone can read the list; the app can\'t change it', async () => {
  await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'places', 'dog-park-a')));
  await assertSucceeds(getDoc(doc(as('alice'), 'places', 'cafe-a')));
  await assertFails(setDoc(doc(as('alice'), 'places', 'my-park'), { name: 'Mine', type: 'dog_park', latitude: 0, longitude: 0 }));
  await assertFails(updateDoc(doc(as('alice'), 'places', 'cafe-a'), { radius: 100000 }));
  await assertFails(deleteDoc(doc(as('alice'), 'places', 'cafe-a')));
});

test('visits: an arrival is saved with the server\'s time, at a listed place, by its owner only', async () => {
  const db = as('alice');
  await assertSucceeds(setDoc(doc(db, path('alice', 'visits', 'cafe-a')), { startedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(db, path('alice', 'visits', 'cafe-a')), { startedAt: serverTimestamp() }), 'arriving again restarts it');
  await assertFails(setDoc(doc(db, path('alice', 'visits', 'cafe-a')), { startedAt: minutesAgo(30) }), 'back-dated by the phone');
  await assertFails(setDoc(doc(db, path('alice', 'visits', 'nowhere')), { startedAt: serverTimestamp() }), 'not a listed place');
  await assertFails(setDoc(doc(db, path('alice', 'visits', 'cafe-a')), { startedAt: serverTimestamp(), extra: 1 }));
  await assertFails(setDoc(doc(as('mallory'), path('alice', 'visits', 'cafe-a')), { startedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(as('mallory'), path('alice', 'visits', 'cafe-a'))));
});

test('check-ins: allowed after the minimum stay: dog park 5 min, cafe 10, restaurant 20', async () => {
  for (const [placeId, enough, tooShort] of [['dog-park-a', 6, 3], ['cafe-a', 11, 8], ['restaurant-a', 21, 15]]) {
    await env.clearFirestore(); await seedPlaces();
    const db = as('alice');
    await arrived('alice', placeId, tooShort);
    await assertFails(checkIn(db, 'alice', placeId), `${placeId} after ${tooShort} min`);
    await arrived('alice', placeId, enough);
    await assertSucceeds(checkIn(db, 'alice', placeId));
  }
});

test('check-ins at partner venues (cafes/): cafe 10 min (also when `type` is missing), restaurant 20', async () => {
  for (const [placeId, enough, tooShort] of [['paws-and-brew', 11, 8], ['bistro', 21, 15]]) {
    await env.clearFirestore(); await seedCafes(); await seedPlaces();
    const db = as('alice');
    await assertSucceeds(setDoc(doc(db, path('alice', 'visits', placeId)), { startedAt: serverTimestamp() }), `arrival at ${placeId}`);
    await arrived('alice', placeId, tooShort);
    await assertFails(checkIn(db, 'alice', placeId), `${placeId} after ${tooShort} min`);
    await arrived('alice', placeId, enough);
    await assertSucceeds(checkIn(db, 'alice', placeId));
  }
  await arrived('alice', 'closed-cafe', 30);
  await assertFails(checkIn(as('alice'), 'alice', 'closed-cafe'), 'partner no longer active');
});

test('check-ins: need an arrival at that place, an active place, +12, and one a day', async () => {
  const db = as('alice');
  await assertFails(checkIn(db, 'alice', 'cafe-a'), 'never arrived');
  await arrived('alice', 'dog-park-a', 30);
  await assertFails(checkIn(db, 'alice', 'cafe-a'), 'arrived somewhere else');
  await arrived('alice', 'gone-park', 30);
  await assertFails(checkIn(db, 'alice', 'gone-park'), 'place no longer active');
  await assertFails(checkIn(db, 'alice', 'dog-park-a', { points: 50 }), 'more points');
  await assertFails(checkIn(db, 'alice', 'dog-park-a', {}, `venue:dog-park-a:${day(0)}`), 'other ID');
  await assertSucceeds(checkIn(db, 'alice', 'dog-park-a'));
  await arrived('alice', 'cafe-a', 30);
  await assertFails(checkIn(db, 'alice', 'cafe-a'), 'second check-in the same day');
});


// ---- Points on hold until a claim is swiped ----

const heldClaim = (claimId, cafeId, rewardId, points) => ({ ...claimDoc(claimId, cafeId, rewardId, points), held: true });
const holdBatch = (db, uid, claim, walletChange = { held: increment(claim.points) }) => claimBatch(db, uid, claim, walletChange);
function settleBatch(db, uid, claim, status, walletChange) {
  const batch = writeBatch(db);
  const time = status === 'collected' ? 'collectedAt' : 'cancelledAt';
  batch.update(doc(db, path(uid, 'claims', claim.claimId)), { status, [time]: serverTimestamp() });
  if (walletChange) batch.set(doc(db, path(uid, 'walkState', 'wallet')), { lastClaim: claim.claimId, ...walletChange }, { merge: true });
  return batch.commit();
}

test('hold: claiming puts the points on hold, not spent; holds can\'t go past the balance', async () => {
  await aliceWithPoints(400); // 400 pts
  const db = as('alice');
  const coffee = heldClaim('VTHOLD00000001', 'paws-and-brew', 'coffee', 300);
  await assertFails(holdBatch(db, 'alice', coffee, { spent: increment(300) }), 'a held claim must hold, not spend');
  await assertSucceeds(holdBatch(db, 'alice', coffee));
  const wallet = (await getDoc(doc(db, path('alice', 'walkState', 'wallet')))).data();
  if (wallet.held !== 300 || (wallet.spent || 0) !== 0) throw new Error(JSON.stringify(wallet));
  // Only 100 free: 180 more can't be held.
  await assertFails(holdBatch(db, 'alice', heldClaim('VTHOLD00000002', 'paws-and-brew', 'dog-treat', 180)), 'over the free points');
  await assertFails(holdBatch(db, 'alice', heldClaim('VTHOLD00000003', 'corner-cafe', 'cookie', 150)), '150 is more than the 100 free');
});

test('hold: swiping to collect moves the points from held to spent, in the same write', async () => {
  await aliceWithPoints(400);
  const db = as('alice');
  const treat = heldClaim('VTHOLD00000011', 'paws-and-brew', 'dog-treat', 180);
  await assertSucceeds(holdBatch(db, 'alice', treat));
  await assertFails(updateDoc(doc(db, path('alice', 'claims', treat.claimId)), { status: 'collected', collectedAt: serverTimestamp() }), 'without the wallet');
  await assertFails(settleBatch(db, 'alice', treat, 'collected', { spent: increment(1), held: increment(-180) }), 'spending less than held');
  await assertSucceeds(settleBatch(db, 'alice', treat, 'collected', { spent: increment(180), held: increment(-180) }));
  const wallet = (await getDoc(doc(db, path('alice', 'walkState', 'wallet')))).data();
  if (wallet.held !== 0 || wallet.spent !== 180) throw new Error(JSON.stringify(wallet));
  await assertFails(settleBatch(db, 'alice', treat, 'cancelled', { held: increment(-180) }), 'collected can\'t be cancelled');
});

test('hold: cancelling releases the held points; a cancelled claim can\'t be collected', async () => {
  await aliceWithPoints(400);
  const db = as('alice');
  const coffee = heldClaim('VTHOLD00000021', 'paws-and-brew', 'coffee', 300);
  await assertSucceeds(holdBatch(db, 'alice', coffee));
  await assertFails(settleBatch(db, 'alice', coffee, 'cancelled', { held: increment(-100) }), 'releasing the wrong amount');
  await assertFails(settleBatch(db, 'alice', coffee, 'cancelled', { held: increment(-300), spent: increment(300) }), 'cancel can\'t spend');
  await assertSucceeds(settleBatch(db, 'alice', coffee, 'cancelled', { held: increment(-300) }));
  await assertFails(settleBatch(db, 'alice', coffee, 'collected', { spent: increment(300), held: increment(-300) }), 'already cancelled');
  // The points are free again.
  await assertSucceeds(holdBatch(db, 'alice', heldClaim('VTHOLD00000022', 'paws-and-brew', 'coffee', 300)));
});

test('hold: claims from before holds keep working (spent on claiming, collect without the wallet, no cancel)', async () => {
  await aliceWithPoints(400);
  const db = as('alice');
  const old = claimDoc('VTOLDCLAIM0001', 'corner-cafe', 'cookie', 150);
  await assertSucceeds(claimBatch(db, 'alice', old));
  await assertFails(settleBatch(db, 'alice', old, 'cancelled', { held: increment(-150) }), 'old claims can\'t be cancelled');
  await assertSucceeds(updateDoc(doc(db, path('alice', 'claims', old.claimId)), { status: 'collected', collectedAt: serverTimestamp() }));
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
  await seed(path('alice', 'checkins', vetId), { type: 'vet_check', code: vetId, reference: 'INV-1', status: 'pending', submittedAt: new Date(), tzOffsetMin: TZ });
  await seed(`codes/${vetId}`, { kind: 'checkin', uid: 'alice', createdAt: new Date() });
  await verifiedChip('alice', CHIP);
  await seed('codes/VTBOBSCODE0001', { kind: 'claim', uid: 'bob', createdAt: new Date() });
  await assertFails(deleteDoc(doc(db, 'codes/VTBOBSCODE0001')), 'only your own codes');
  for (const p of [`codes/${vetId}`, `microchips/${CHIP}`, path('alice', 'verification', 'microchip'), path('alice', 'awards', `goal:${day(0)}`), path('alice', 'checkins', vetId), path('alice', 'walkState', 'summary'), path('alice', 'walkState', 'wallet'), path('alice', 'walkState', 'points')]) {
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
