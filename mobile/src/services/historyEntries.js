import { walkingPoints } from './walkMath';

const BONUS_LABELS = {
  daily_goal: 'Daily goal bonus',
  streak_7: '7-day streak bonus',
  streak_30: '30-day streak bonus',
  venue_checkin: 'Venue check-in',
  vet_check: 'Vet check-up',
  council_registration: 'Council registration',
};

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
// Day distance not covered by saved walks (e.g. walking from before walks were
// saved one by one) only gets its own "Earlier walking" row if it's at least this much.
const MIN_UNMATCHED_METERS = 1;

// Local noon on a date, so a day's row groups and filters under its own calendar day.
export function dayTimestamp(date) {
  const match = DATE.exec(date);
  if (!match) return NaN;
  const [, year, month, day] = match.map(Number);
  return new Date(year, month - 1, day, 12).getTime();
}

export function bonusLabel(type) {
  return BONUS_LABELS[type] || 'Bonus points';
}

export const validWalkRecord = (walk) =>
  !!walk &&
  typeof walk.id === 'string' &&
  DATE.test(walk.date) &&
  Number.isFinite(walk.startedAt) &&
  Number.isFinite(walk.endedAt) &&
  walk.endedAt >= walk.startedAt &&
  Number.isFinite(walk.meters) &&
  walk.meters >= 0;

// Walking points are earned per day (8 per km, max 40), so each walk is worth what it
// added to that day's total, in the order walked. A day's walk rows always add up to
// walkingPoints(day total).
function walkRows(walkDays, walks) {
  const byDate = new Map();
  for (const walk of walks.filter(validWalkRecord)) {
    if (!byDate.has(walk.date)) byDate.set(walk.date, []);
    byDate.get(walk.date).push(walk);
  }
  const dates = new Set([...Object.keys(walkDays).filter((d) => DATE.test(d) && walkDays[d] > 0), ...byDate.keys()]);
  const rows = [];
  for (const date of dates) {
    const saved = (byDate.get(date) || []).sort((a, b) => a.startedAt - b.startedAt);
    const savedMeters = saved.reduce((sum, walk) => sum + walk.meters, 0);
    const dayTotal = Math.max(Number.isFinite(walkDays[date]) ? walkDays[date] : 0, savedMeters);
    let walked = 0;
    for (const walk of saved) {
      const points = walkingPoints(walked + walk.meters) - walkingPoints(walked);
      walked += walk.meters;
      rows.push({
        id: `walk:${walk.id}`,
        type: 'walk',
        walkId: walk.id,
        date,
        atMs: walk.startedAt,
        endedAt: walk.endedAt,
        seconds: walk.seconds,
        steps: walk.steps,
        meters: walk.meters,
        points,
      });
    }
    const unmatched = dayTotal - savedMeters;
    if (unmatched >= MIN_UNMATCHED_METERS) {
      rows.push({
        id: `walk-day:${date}`,
        type: 'walk',
        earlier: true,
        date,
        atMs: dayTimestamp(date),
        meters: unmatched,
        points: walkingPoints(dayTotal) - walkingPoints(savedMeters),
      });
    }
  }
  return rows;
}

// Check-ins: vet check / council registration requests (with their review status
// and, once approved, the points they added) and venue check-in awards.
function checkinRows(checkins, awards) {
  const awardFor = new Map(awards.filter((a) => a?.checkinId).map((a) => [a.checkinId, a]));
  const requests = checkins
    .filter((c) => c && typeof c.id === 'string' && typeof c.type === 'string')
    .map((c) => {
      const award = awardFor.get(c.id);
      return {
        id: `checkin:${c.id}`,
        type: 'checkin',
        checkinType: c.type,
        status: award ? 'approved' : c.status || 'pending',
        code: c.code || c.id,
        reference: c.reference,
        reviewNote: c.reviewNote,
        reviewedAt: c.reviewedAt ?? null,
        atMs: c.submittedAt,
        points: award ? award.points : null,
        awardedAt: award?.at ?? null,
      };
    });
  const venues = awards
    .filter((a) => a?.type === 'venue_checkin' && Number.isFinite(a.points))
    .map((a) => ({
      id: `checkin:${a.id}`,
      type: 'checkin',
      checkinType: 'venue_checkin',
      status: 'approved',
      venueId: a.venueId,
      atMs: Number.isFinite(a.at) ? a.at : dayTimestamp(a.date),
      points: a.points,
      awardedAt: a.at,
    }));
  return [...requests, ...venues];
}

// Builds the History rows: one per saved walk (plus "Earlier walking" for any day
// distance without walk records), point awards (goal, streak, other bonuses),
// check-ins and claims.
export function buildHistoryEntries({ walkDays = {}, walks = [], awards = [], claims = [], checkins = [] }) {
  const checkinIds = new Set(checkins.map((c) => c?.id));
  const bonuses = awards
    .filter((award) => award && Number.isFinite(award.points) && award.points > 0)
    // Shown on their check-in row instead.
    .filter((award) => award.type !== 'venue_checkin' && !(award.checkinId && checkinIds.has(award.checkinId)))
    .map((award) => ({
      id: `bonus:${award.id}`,
      type: 'bonus',
      bonusType: award.type,
      date: award.date,
      atMs: Number.isFinite(award.at) ? award.at : dayTimestamp(award.date),
      points: award.points,
    }));
  const rewardClaims = claims.map((claim) => ({
    id: `claim:${claim.claimId}`,
    type: 'claim',
    atMs: Date.parse(claim.createdAt),
    // Cancelled claims cost nothing (their held points were released).
    merchant: claim.cafeName,
    item: claim.rewardName,
    cost: claim.status === 'cancelled' ? 0 : claim.points,
    claim,
  }));
  return [...walkRows(walkDays, walks), ...bonuses, ...checkinRows(checkins, awards), ...rewardClaims];
}

export function matchesHistoryTab(entry, tab) {
  if (tab === 'all') return true;
  if (tab === 'walk') return entry.type === 'walk' || entry.type === 'bonus';
  if (tab === 'checkin') return entry.type === 'checkin';
  if (tab === 'claim') return entry.type === 'claim';
  if (tab === 'unclaimed') return entry.type === 'claim' && entry.claim?.status === 'ready';
  return false;
}

// Australian-style date and time, e.g. "21/10/2026, 6:05 pm".
export function formatHistoryTime(ms) {
  if (!Number.isFinite(ms)) return 'Unknown time';
  const d = new Date(ms);
  const pad = (v) => String(v).padStart(2, '0');
  const hours = d.getHours() % 12 || 12;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${hours}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'am' : 'pm'}`;
}

// "1h 05m" or "23m 10s".
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const s = Math.floor(seconds);
  const pad = (v) => String(v).padStart(2, '0');
  return s >= 3600
    ? `${Math.floor(s / 3600)}h ${pad(Math.floor((s % 3600) / 60))}m`
    : `${Math.floor(s / 60)}m ${pad(s % 60)}s`;
}
