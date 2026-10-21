import { validCoordinate, walkingPoints } from './walkMath';

export const totalEarned = (days) => Object.values(days).reduce((sum, meters) => sum + walkingPoints(meters), 0);
export const pointsBalance = (ledger) => totalEarned(ledger.days)
  - ledger.entries.filter((e) => e.type === 'claim').reduce((sum, e) => sum + e.cost, 0);

export function validateDays(days) {
  if (!days || typeof days !== 'object' || Array.isArray(days)
    || Object.entries(days).some(([date, meters]) => !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(meters) || meters < 0)) {
    throw new Error('Invalid saved walk data');
  }
  return days;
}

export function loadPointsLedger(raw, legacyRaw) {
  if (raw === null) return { version: 1, days: validateDays(legacyRaw === null ? {} : JSON.parse(legacyRaw)), entries: [] };
  const ledger = JSON.parse(raw);
  if (ledger?.version !== 1 || !Array.isArray(ledger.entries)) throw new Error('Invalid points history');
  validateDays(ledger.days);
  const ids = new Set();
  for (const e of ledger.entries) {
    if (!e || typeof e.id !== 'string' || !e.id || ids.has(e.id) || !Number.isFinite(e.atMs)) throw new Error('Invalid history entry');
    ids.add(e.id);
    if (e.type === 'walk') {
      if (e.detailsDeleted === true) {
        if (!Number.isInteger(e.points) || e.points < 0
          || Object.keys(e).some((key) => !['id', 'type', 'atMs', 'points', 'detailsDeleted'].includes(key))) {
          throw new Error('Invalid retained walk transaction');
        }
        continue;
      }
      if (!Number.isFinite(e.startedAt) || !Number.isFinite(e.endedAt) || e.endedAt < e.startedAt
        || !Number.isInteger(e.points) || e.points < 0 || !Number.isFinite(e.seconds) || e.seconds < 0
        || !Number.isFinite(e.meters) || e.meters < 0
        || (e.location !== null && !validCoordinate(e.location))) throw new Error('Invalid walk entry');
    } else if (e.type === 'claim') {
      const freeTestClaim = e.cost === 0 && e.testRedemption === true && Number.isInteger(e.cataloguePoints) && e.cataloguePoints > 0;
      if (!Number.isInteger(e.cost) || (e.cost <= 0 && !freeTestClaim) || typeof e.merchant !== 'string' || !e.merchant.trim()
        || typeof e.item !== 'string' || !e.item.trim()) throw new Error('Invalid claim entry');
    } else throw new Error('Unknown history type');
  }
  if (pointsBalance(ledger) < 0) throw new Error('Invalid points balance');
  return ledger;
}

export function recordWalk(ledger, { id, startedAt, endedAt, session, points }) {
  const existing = ledger.entries.find((e) => e.id === id);
  if (existing) {
    if (existing.type !== 'walk') throw new Error('History ID conflict.');
    return ledger;
  }
  const first = session.path[0];
  const entry = { id, type: 'walk', atMs: endedAt, startedAt, endedAt,
    seconds: session.seconds, meters: session.meters, points,
    location: validCoordinate(first) ? { latitude: first.latitude, longitude: first.longitude } : null };
  const next = { ...ledger, entries: [...ledger.entries, entry] };
  return loadPointsLedger(JSON.stringify(next), null);
}

export function recordClaim(ledger, { id, atMs, merchant, item, cost }) {
  const existing = ledger.entries.find((e) => e.id === id);
  if (existing) {
    if (existing.type !== 'claim' || existing.merchant !== merchant || existing.item !== item || existing.cost !== cost) {
      throw new Error('Claim ID conflict.');
    }
    return ledger;
  }
  if (!Number.isInteger(cost) || cost <= 0) throw new Error('Invalid reward cost.');
  if (cost > pointsBalance(ledger)) throw new Error('Not enough points for this reward.');
  const next = { ...ledger, entries: [...ledger.entries, { id, type: 'claim', atMs, merchant, item, cost }] };
  return loadPointsLedger(JSON.stringify(next), null);
}

// Remove walk metadata while retaining the dated points transaction.
export function removeWalkRecord(ledger, id) {
  if (typeof id !== 'string' || !id) throw new Error('Invalid walk record.');
  const existing = ledger.entries.find((entry) => entry.id === id);
  if (!existing) return ledger;
  if (existing.type !== 'walk') throw new Error('Reward claims cannot be deleted.');
  if (existing.detailsDeleted === true) return ledger;
  const transaction = { id: existing.id, type: 'walk', atMs: existing.atMs,
    points: existing.points, detailsDeleted: true };
  return { ...ledger, entries: ledger.entries.map((entry) => entry.id === id ? transaction : entry) };
}

export function formatHistoryTime(ms) {
  if (!Number.isFinite(ms)) return 'Unknown time';
  const d = new Date(ms), pad = (v) => String(v).padStart(2, '0');
  const offset = -d.getTimezoneOffset();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} (UTC${offset >= 0 ? '+' : '-'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)})`;
}

export function locationLabel(location) {
  return validCoordinate(location) ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}` : 'Location unknown';
}
