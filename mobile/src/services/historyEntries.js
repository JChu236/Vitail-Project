import { walkingPoints } from './walkMath';

const BONUS_LABELS = {
  daily_goal: 'Daily goal bonus',
  streak_7: '7-day streak bonus',
  streak_30: '30-day streak bonus',
  venue_checkin: 'Venue check-in',
  vet_check: 'Vet check',
  council_registration: 'Council registration',
};

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// Walks are stored as one distance total per day, so each day becomes one walk row,
// placed at local noon so it groups and filters under its own calendar day.
export function dayTimestamp(date) {
  const match = DATE.exec(date);
  if (!match) return NaN;
  const [, year, month, day] = match.map(Number);
  return new Date(year, month - 1, day, 12).getTime();
}

export function bonusLabel(type) {
  return BONUS_LABELS[type] || 'Bonus points';
}

// Builds the History rows from the data the app already keeps: daily walk distance,
// point awards (goal, streak and other bonuses) and reward claims.
export function buildHistoryEntries({ walkDays = {}, awards = [], claims = [] }) {
  const walks = Object.entries(walkDays)
    .filter(([date, meters]) => DATE.test(date) && Number.isFinite(meters) && meters > 0)
    .map(([date, meters]) => ({ id: `walk:${date}`, type: 'walk', date, atMs: dayTimestamp(date), meters, points: walkingPoints(meters) }));
  const bonuses = awards
    .filter((award) => award && Number.isFinite(award.points) && award.points > 0)
    .map((award) => ({
      id: `bonus:${award.id}`, type: 'bonus', bonusType: award.type, date: award.date,
      atMs: Number.isFinite(award.at) ? award.at : dayTimestamp(award.date), points: award.points,
    }));
  const rewardClaims = claims.map((claim) => ({
    id: `claim:${claim.claimId}`, type: 'claim', atMs: Date.parse(claim.createdAt),
    merchant: claim.cafeName, item: claim.rewardName, cost: claim.points, claim,
  }));
  return [...walks, ...bonuses, ...rewardClaims];
}

export function matchesHistoryTab(entry, tab) {
  if (tab === 'all') return true;
  if (tab === 'walk') return entry.type === 'walk' || entry.type === 'bonus';
  if (tab === 'claim') return entry.type === 'claim';
  if (tab === 'unclaimed') return entry.type === 'claim' && entry.claim?.status === 'ready';
  return false;
}

export function formatHistoryTime(ms) {
  if (!Number.isFinite(ms)) return 'Unknown time';
  const d = new Date(ms);
  const pad = (v) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
