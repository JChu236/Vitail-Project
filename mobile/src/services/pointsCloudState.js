import { validPointsLedger } from './pointsRules';

// Pure helpers for syncing the points ledger and reward claims to Firestore
// (users/{uid}/walkState/points and users/{uid}/walkState/claims).
//
// Both lists only ever grow, and a claim only ever moves from 'ready' to
// 'collected', so merging two copies is a union by ID. Phones never overwrite
// each other, and uploading the same list twice changes nothing.

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const asList = (value) => (Array.isArray(value) ? value : []);

export const validRecord = (record) => validPointsLedger([record]);

export function validClaim(claim) {
  return isObject(claim)
    && typeof claim.claimId === 'string' && claim.claimId.length > 0
    && typeof claim.rewardId === 'string' && typeof claim.cafeId === 'string'
    && Number.isFinite(claim.points) && claim.points > 0
    && (claim.status === 'ready' || claim.status === 'collected')
    && typeof claim.createdAt === 'string';
}

// Awards: one entry per ID, keeping the earliest if two phones recorded the same award.
export function mergeRecords(a, b) {
  const byId = new Map();
  for (const record of [...asList(a), ...asList(b)]) {
    if (!validRecord(record)) continue;
    const existing = byId.get(record.id);
    if (!existing || record.at < existing.at) byId.set(record.id, record);
  }
  return [...byId.values()].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
}

// Claims: one entry per claim ID; once collected on any phone, it stays collected.
export function mergeClaims(a, b) {
  const byId = new Map();
  for (const claim of [...asList(a), ...asList(b)]) {
    if (!validClaim(claim)) continue;
    const existing = byId.get(claim.claimId);
    if (!existing) { byId.set(claim.claimId, claim); continue; }
    const collected = existing.status === 'collected' || claim.status === 'collected';
    const collectedAt = [existing.collectedAt, claim.collectedAt].filter(Boolean).sort()[0] || null;
    byId.set(claim.claimId, { ...existing, status: collected ? 'collected' : 'ready', collectedAt });
  }
  // Newest first, as the history screen shows them. The ID tie-break keeps the
  // order identical on every phone, so an unchanged list is never re-uploaded.
  const key = (c) => `${c.createdAt}|${c.claimId}`;
  return [...byId.values()].sort((x, y) => (key(x) < key(y) ? 1 : key(x) > key(y) ? -1 : 0));
}

// Text form of a list for "has anything changed?" checks. Field order is ignored
// because Firestore returns fields sorted by name, not in the order they were saved.
export function listKey(value) {
  if (Array.isArray(value)) return `[${value.map(listKey).join(',')}]`;
  if (isObject(value)) {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${listKey(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

// Every claim spends its points as soon as it's made, whether or not it's been collected yet.
export function spentPoints(claims) {
  return asList(claims).reduce((sum, claim) => sum + (validClaim(claim) ? claim.points : 0), 0);
}

// Saved walks (one record per walk, for History): one entry per ID, oldest first.
export function validWalk(walk) {
  return isObject(walk) && typeof walk.id === 'string' && walk.id === `walk:${walk.startedAt}`
    && /^\d{4}-\d{2}-\d{2}$/.test(walk.date)
    && Number.isFinite(walk.startedAt) && Number.isFinite(walk.endedAt) && walk.endedAt >= walk.startedAt
    && Number.isFinite(walk.meters) && walk.meters >= 0 && walk.meters <= 60000
    && Number.isFinite(walk.seconds) && walk.seconds >= 0 && Number.isFinite(walk.steps) && walk.steps >= 0;
}

export function mergeWalks(a, b) {
  const byId = new Map();
  for (const walk of [...asList(a), ...asList(b)]) if (validWalk(walk) && !byId.has(walk.id)) byId.set(walk.id, walk);
  return [...byId.values()].sort((x, y) => x.startedAt - y.startedAt);
}
