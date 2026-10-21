import { dayKey, walkingPoints } from './walkMath';

export const DAILY_ACTIVITY_CAP = 72;
export const DEFAULT_GOAL_KM = 4;
const AMOUNTS = { daily_goal: 20, venue_checkin: 12, vet_check: 200, council_registration: 300 };
const SIXTY_DAYS = 60 * 24 * 60 * 60 * 1000;

export function validPointsLedger(records) {
  return Array.isArray(records) && records.every(r => r && AMOUNTS[r.type] === r.points
    && Number.isFinite(r.at) && r.date === dayKey(r.at) && typeof r.id === 'string' && r.id.length > 0
    && (r.type !== 'venue_checkin' || typeof r.venueId === 'string' && r.venueId.length > 0)
    && (r.type !== 'council_registration' || typeof r.cycleId === 'string' && r.cycleId.length > 0));
}

export function dailyActivityPoints(meters, records, date) {
  return Math.min(DAILY_ACTIVITY_CAP, walkingPoints(meters)
    + (records.some(r => r.date === date && r.type === 'daily_goal') ? 20 : 0)
    + (records.some(r => r.date === date && r.type === 'venue_checkin') ? 12 : 0));
}

// Only call for completed goals or verified events; timestamps are assigned locally.
// Production verification must come from a trusted backend, not a client boolean.
export function awardPoints(records, event, now = Date.now()) {
  const reject = reason => ({ records, awarded: 0, reason });
  if (!Number.isFinite(now) || !event || !AMOUNTS[event.type] || typeof event.id !== 'string' || !event.id.trim()) return reject('Invalid reward');
  if (event.verified !== true) return reject('Verification required');
  if (records.some(r => r.id === event.id)) return reject('Already claimed');
  const date = dayKey(now);
  const sameDay = records.filter(r => r.date === date);
  if (event.type === 'daily_goal' && sameDay.some(r => r.type === event.type)) return reject('Daily goal already rewarded');
  if (event.type === 'venue_checkin') {
    if (typeof event.venueId !== 'string' || !event.venueId.trim()) return reject('Venue required');
    if (sameDay.some(r => r.type === event.type && r.venueId === event.venueId)) return reject('Venue already rewarded today');
    if (sameDay.some(r => r.type === event.type)) return reject('Daily check-in cap reached');
  }
  const sameYear = records.filter(r => r.date.slice(0, 4) === date.slice(0, 4));
  if (event.type === 'vet_check') {
    if (sameYear.filter(r => r.type === event.type).length >= 2) return reject('Annual vet check cap reached');
    if (records.some(r => r.type === event.type && now - r.at < SIXTY_DAYS)) return reject('Wait at least 60 days between vet checks');
  }
  if (event.type === 'council_registration') {
    if (typeof event.cycleId !== 'string' || !event.cycleId.trim()) return reject('Registration cycle required');
    if (records.some(r => r.type === event.type && r.cycleId === event.cycleId)) return reject('Registration cycle already rewarded');
    if (sameYear.some(r => r.type === event.type)) return reject('Annual registration cap reached');
  }
  const record = { id: event.id, type: event.type, points: AMOUNTS[event.type], at: now, date,
    ...(event.venueId ? { venueId: event.venueId } : {}), ...(event.cycleId ? { cycleId: event.cycleId } : {}) };
  return { records: [...records, record], awarded: record.points, reason: null };
}
