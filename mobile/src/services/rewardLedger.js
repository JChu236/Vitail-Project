import { recordClaim, loadPointsLedger, pointsBalance } from './pointsLedger';
import { CAFES } from './rewardCatalogue';
import { REWARD_TEST_MODE } from './rewardConfig';

export function validateRewardClaims(claims) {
  if (!Array.isArray(claims)) throw new Error('Invalid reward claims');
  const ids = new Set();
  for (const c of claims) {
    if (!c || typeof c.claimId !== 'string' || !c.claimId || ids.has(c.claimId)
      || !['cafeId', 'cafeName', 'rewardId', 'rewardName'].every((k) => typeof c[k] === 'string' && c[k].trim())
      || !Number.isInteger(c.points) || (c.points <= 0 && !(c.points === 0 && c.testRedemption === true && Number.isInteger(c.cataloguePoints) && c.cataloguePoints > 0)) || !['ready', 'collected'].includes(c.status)
      || (c.paymentPending !== undefined && typeof c.paymentPending !== 'boolean')
      || (c.paymentPending === true && (c.status !== 'ready' || c.legacy || c.testRedemption || c.points <= 0))
      || !Number.isFinite(Date.parse(c.createdAt))
      || (c.status === 'collected' ? !Number.isFinite(Date.parse(c.collectedAt)) : c.collectedAt !== null)) {
      throw new Error('Invalid reward claim');
    }
    ids.add(c.claimId);
  }
  return claims;
}

export function importRewardClaims(ledger, raw) {
  if (ledger.rewardClaims !== undefined) {
    validateRewardClaims(ledger.rewardClaims); return ledger;
  }
  const claims = validateRewardClaims(raw === null ? [] : JSON.parse(raw));
  // The base app created these IDs without charging points. Do not invent
  // historical charges or retroactively reduce an existing balance.
  return { ...ledger, rewardClaims: claims.map((c) => ({ ...c, legacy: true })) };
}

export function createRewardClaim(ledger, { claimId, cafeId, rewardId, atMs }, testMode = REWARD_TEST_MODE) {
  const existing = (ledger.rewardClaims || []).find((c) => c.claimId === claimId);
  if (existing) {
    if (existing.cafeId !== cafeId || existing.rewardId !== rewardId) throw new Error('Claim ID conflict.');
    return { ledger, claim: existing };
  }
  if (typeof claimId !== 'string' || !claimId) throw new Error('Invalid claim ID.');
  const cafe = CAFES.find((c) => c.id === cafeId);
  const reward = cafe?.rewards.find((r) => r.id === rewardId);
  if (!reward) throw new Error('Reward is not available.');
  const cost = testMode ? 0 : reward.points;
  const testFields = testMode ? { testRedemption: true, cataloguePoints: reward.points } : {};
  const paymentPending = !testMode && pointsBalance(ledger) < cost;
  const claim = { claimId, cafeId, cafeName: cafe.name, rewardId, rewardName: reward.name,
    points: cost, ...testFields, ...(paymentPending ? { paymentPending: true } : {}), status: 'ready', createdAt: new Date(atMs).toISOString(), collectedAt: null };
  const entry = { id: `reward:${claimId}`, type: 'claim', atMs, merchant: cafe.name, item: reward.name, cost, ...testFields };
  const next = paymentPending ? ledger : testMode
    ? loadPointsLedger(JSON.stringify({ ...ledger, entries: [...ledger.entries, entry] }), null)
    : recordClaim(ledger, entry);
  return { ledger: { ...next, rewardClaims: [claim, ...(ledger.rewardClaims || [])] }, claim };
}

export function collectRewardClaim(ledger, claimId, atMs) {
  const existing = (ledger.rewardClaims || []).find((c) => c.claimId === claimId);
  if (!existing) throw new Error('Claim not found.');
  if (existing.status === 'collected') return { ledger, claim: existing };
  const next = existing.paymentPending ? recordClaim(ledger, { id: `reward:${claimId}`, atMs, merchant: existing.cafeName, item: existing.rewardName, cost: existing.points }) : ledger;
  const claim = { ...existing, ...(existing.paymentPending ? { paymentPending: false } : {}), status: 'collected', collectedAt: new Date(atMs).toISOString() };
  return { ledger: { ...next, rewardClaims: ledger.rewardClaims.map((c) => c.claimId === claimId ? claim : c) }, claim };
}

export function unclaimedRewards(claims) {
  return claims.filter((claim) => claim.status === 'ready');
}
