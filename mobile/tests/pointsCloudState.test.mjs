import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const mathUrl = dataUrl(await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8'));
const rulesUrl = dataUrl(
  (await readFile(new URL('../src/services/pointsRules.js', import.meta.url), 'utf8')).replace(
    "'./walkMath'",
    `'${mathUrl}'`,
  ),
);
const { mergeRecords, mergeClaims, spentPoints, heldPoints, validClaim, listKey } = await import(
  dataUrl(
    (await readFile(new URL('../src/services/pointsCloudState.js', import.meta.url), 'utf8')).replace(
      "'./pointsRules'",
      `'${rulesUrl}'`,
    ),
  )
);
const { dayKey } = await import(mathUrl);

const at = new Date(2026, 9, 21, 18).getTime();
const record = (id, type, points, time = at) => ({ id, type, points, at: time, date: dayKey(time) });
const claim = (claimId, extra = {}) => ({
  claimId,
  cafeId: 'paws-and-brew',
  cafeName: 'Cafe1',
  rewardId: 'dog-treat',
  rewardName: 'Dog Treat',
  points: 180,
  status: 'ready',
  createdAt: '2026-10-21T08:00:00.000Z',
  collectedAt: null,
  ...extra,
});

test('awards from two phones are combined, and the same award is only counted once', () => {
  const phoneA = [record('goal:2026-10-21', 'daily_goal', 20)];
  const phoneB = [record('goal:2026-10-21', 'daily_goal', 20, at + 5000), record('vet-1', 'vet_check', 200)];
  const merged = mergeRecords(phoneA, phoneB);
  assert.deepEqual(
    merged.map((r) => r.id),
    ['goal:2026-10-21', 'vet-1'],
  );
  assert.equal(merged[0].at, at, 'keeps the earliest copy of a duplicate');
  assert.deepEqual(mergeRecords(merged, merged), merged, 'uploading twice changes nothing');
});

test('invalid or tampered award entries are dropped when merging', () => {
  const tampered = { ...record('goal:x', 'daily_goal', 20), points: 9999 };
  assert.deepEqual(mergeRecords([tampered, null, 'junk'], undefined), []);
});

test('claims from two phones are combined and collection is never undone', () => {
  const ready = claim('VT1');
  const collected = claim('VT1', { status: 'collected', collectedAt: '2026-10-21T09:00:00.000Z' });
  const other = claim('VT2', { createdAt: '2026-10-21T10:00:00.000Z' });
  const merged = mergeClaims([ready], [collected, other]);
  assert.deepEqual(
    merged.map((c) => c.claimId),
    ['VT2', 'VT1'],
    'newest first',
  );
  assert.equal(merged[1].status, 'collected');
  assert.equal(mergeClaims([collected], [ready])[0].status, 'collected', 'order of phones does not matter');
  assert.deepEqual(mergeClaims(merged, merged), merged);
});

test('every valid claim spends its points, collected or not', () => {
  assert.equal(spentPoints([claim('A'), claim('B', { status: 'collected', points: 300 }), { junk: true }]), 480);
  assert.equal(spentPoints(undefined), 0);
  assert.equal(validClaim(claim('C', { points: -5 })), false);
});

test('a list read back from the cloud matches the phone copy even with fields in a different order', () => {
  const local = [record('goal:2026-10-21', 'daily_goal', 20)];
  // Firestore hands map fields back sorted by name, not in the order they were written.
  const fromCloud = local.map((r) => Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1))));
  assert.notEqual(JSON.stringify(fromCloud), JSON.stringify(local));
  assert.equal(listKey(fromCloud), listKey(local));
  assert.notEqual(listKey([...local, record('vet-1', 'vet_check', 200)]), listKey(local));
  assert.equal(listKey([claim('A')]), listKey(mergeClaims([], [claim('A')])));
});

test('points on hold until swiped: held claims are not spent; collecting spends, cancelling releases', () => {
  const c = (id, status, points, extra = {}) => ({
    claimId: id,
    cafeId: 'cafe',
    rewardId: 'r',
    points,
    status,
    createdAt: '2026-10-22T01:00:00.000Z',
    collectedAt: null,
    ...extra,
  });
  const claims = [
    c('HELD', 'ready', 150, { held: true }),
    c('DONE', 'collected', 300, { held: true }),
    c('GONE', 'cancelled', 200, { held: true }),
    c('OLD', 'ready', 180), // claimed before holds: already spent
  ];
  assert.equal(heldPoints(claims), 150);
  assert.equal(spentPoints(claims), 300 + 180);
  assert.equal(validClaim(c('X', 'cancelled', 10)), true);
  // Cancelled on one phone, still ready on another: it stays cancelled.
  const merged = mergeClaims(
    [c('HELD', 'ready', 150, { held: true })],
    [c('HELD', 'cancelled', 150, { held: true, cancelledAt: '2026-10-22T02:00:00.000Z' })],
  );
  assert.equal(merged[0].status, 'cancelled');
  assert.equal(merged[0].cancelledAt, '2026-10-22T02:00:00.000Z');
  // Collected wins over everything.
  assert.equal(
    mergeClaims([c('A', 'collected', 5, { collectedAt: '2026-10-22T03:00:00.000Z' })], [c('A', 'ready', 5)])[0].status,
    'collected',
  );
});
