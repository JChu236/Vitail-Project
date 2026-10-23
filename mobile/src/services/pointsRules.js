import { dayKey, walkingPoints } from './walkMath';

export const DAILY_ACTIVITY_CAP = 72;
export const DEFAULT_GOAL_KM = 4;
const AMOUNTS = {
  daily_goal: 20,
  venue_checkin: 12,
  vet_check: 200,
  council_registration: 300,
  streak_7: 20,
  streak_30: 100,
};

// Read-only copy of the amounts, for screens that explain them (e.g. the app tour).
export const POINT_AMOUNTS = Object.freeze({ ...AMOUNTS });

// Streak milestones: each pays once per account, on top of the daily cap.
export const STREAK_BONUSES = Object.freeze([
  { days: 7, type: 'streak_7', points: AMOUNTS.streak_7 },
  { days: 30, type: 'streak_30', points: AMOUNTS.streak_30 },
]);
export const STREAK_BONUS_TYPES = STREAK_BONUSES.map((b) => b.type);

// The next milestone this account hasn't earned yet, or null once both are done.
export function nextStreakBonus(records) {
  return STREAK_BONUSES.find((bonus) => !records.some((r) => r.type === bonus.type)) || null;
}

// Streak card message: on the day the streak reaches 7 or 30 (when that bonus is
// earned), and while the next unearned bonus is coming up (halfway, then the last
// 2 days), a cheer for reaching 7 or 30 days again once that bonus is used, and a
// nudge to start one at 0 days. Null means show the usual caption. A bonus added late (e.g. the app first
// sees a 10-day streak) isn't announced, because the streak didn't hit 7 today.
export function streakBonusMessage(streak, records, today) {
  const hitToday = STREAK_BONUSES.find(
    (b) => streak === b.days && records.some((r) => r.type === b.type && r.date === today),
  );
  if (hitToday) return `${hitToday.days}-day streak! +${hitToday.points} pts bonus earned`;
  // Reaching 7 or 30 again after that bonus was already earned: still worth a cheer.
  if (streak === 7) return 'One week strong! 7 days in a row';
  if (streak === 30) return '30 days in a row! A whole month of walks';
  if (streak === 0) return "Hit today's goal to start a streak!";
  const bonus = nextStreakBonus(records);
  if (!bonus || streak >= bonus.days) return null;
  const left = bonus.days - streak;
  if (left <= 2)
    return `${left} more day${left === 1 ? '' : 's'} to your ${bonus.days}-day bonus: +${bonus.points} pts`;
  if (streak === Math.ceil(bonus.days / 2)) return `Halfway to your ${bonus.days}-day bonus: +${bonus.points} pts`;
  return null;
}
const SIXTY_DAYS = 60 * 24 * 60 * 60 * 1000;

export function validPointsLedger(records) {
  return (
    Array.isArray(records) &&
    records.every(
      (r) =>
        r &&
        AMOUNTS[r.type] === r.points &&
        Number.isFinite(r.at) &&
        r.date === dayKey(r.at) &&
        typeof r.id === 'string' &&
        r.id.length > 0 &&
        (r.type !== 'venue_checkin' || (typeof r.venueId === 'string' && r.venueId.length > 0)) &&
        (r.type !== 'council_registration' || (typeof r.cycleId === 'string' && r.cycleId.length > 0)),
    )
  );
}

export function dailyActivityPoints(meters, records, date) {
  return Math.min(
    DAILY_ACTIVITY_CAP,
    walkingPoints(meters) +
      (records.some((r) => r.date === date && r.type === 'daily_goal') ? 20 : 0) +
      (records.some((r) => r.date === date && r.type === 'venue_checkin') ? 12 : 0),
  );
}

// Only call for completed goals or verified events; timestamps are assigned locally.
// `verified` is only the app's own check: firebase/firestore.rules checks every award again on the server.
export function awardPoints(records, event, now = Date.now()) {
  const reject = (reason) => ({ records, awarded: 0, reason });
  if (!Number.isFinite(now) || !event || !AMOUNTS[event.type] || typeof event.id !== 'string' || !event.id.trim())
    return reject('Invalid reward');
  if (event.verified !== true) return reject('Verification required');
  if (records.some((r) => r.id === event.id)) return reject('Already claimed');
  if (STREAK_BONUS_TYPES.includes(event.type) && records.some((r) => r.type === event.type))
    return reject('Streak bonus already earned');
  const date = dayKey(now);
  const sameDay = records.filter((r) => r.date === date);
  if (event.type === 'daily_goal' && sameDay.some((r) => r.type === event.type))
    return reject('Daily goal already rewarded');
  if (event.type === 'venue_checkin') {
    if (typeof event.venueId !== 'string' || !event.venueId.trim()) return reject('Venue required');
    if (sameDay.some((r) => r.type === event.type && r.venueId === event.venueId))
      return reject('Venue already rewarded today');
    if (sameDay.some((r) => r.type === event.type)) return reject('Daily check-in cap reached');
  }
  const sameYear = records.filter((r) => r.date.slice(0, 4) === date.slice(0, 4));
  if (event.type === 'vet_check') {
    if (sameYear.filter((r) => r.type === event.type).length >= 2) return reject('Annual vet check cap reached');
    if (records.some((r) => r.type === event.type && now - r.at < SIXTY_DAYS))
      return reject('Wait at least 60 days between vet checks');
  }
  if (event.type === 'council_registration') {
    if (typeof event.cycleId !== 'string' || !event.cycleId.trim()) return reject('Registration cycle required');
    if (records.some((r) => r.type === event.type && r.cycleId === event.cycleId))
      return reject('Registration cycle already rewarded');
    if (sameYear.some((r) => r.type === event.type)) return reject('Annual registration cap reached');
  }
  const record = {
    id: event.id,
    type: event.type,
    points: AMOUNTS[event.type],
    at: now,
    date,
    ...(event.venueId ? { venueId: event.venueId } : {}),
    ...(event.cycleId ? { cycleId: event.cycleId } : {}),
    ...(event.checkinId ? { checkinId: event.checkinId } : {}),
  };
  return { records: [...records, record], awarded: record.points, reason: null };
}

// Today's points by kind (for Home), and the total ever earned from walking and awards.
//  pointRecords  every award; metersByDay  { date: meters walked }
//  dailyMeters   metres walked today; streak  days in a row; today  'YYYY-MM-DD'
export function dailyPointTotals({ pointRecords, metersByDay, dailyMeters, streak, today }) {
  const todayRecords = pointRecords.filter((r) => r.date === today);
  const sum = (records) => records.reduce((total, r) => total + r.points, 0);
  return {
    dailyActivityPoints: dailyActivityPoints(dailyMeters, pointRecords, today),
    dailyGoalPoints: todayRecords.some((r) => r.type === 'daily_goal') ? 20 : 0,
    dailyCheckInPoints: todayRecords.some((r) => r.type === 'venue_checkin') ? 12 : 0,
    dailyVerificationPoints: sum(todayRecords.filter((r) => ['vet_check', 'council_registration'].includes(r.type))),
    dailyStreakBonusPoints: sum(todayRecords.filter((r) => STREAK_BONUS_TYPES.includes(r.type))),
    streakMessage: streakBonusMessage(streak, pointRecords, today),
    totalPoints:
      Object.values(metersByDay).reduce((total, meters) => total + walkingPoints(meters), 0) + sum(pointRecords),
  };
}
