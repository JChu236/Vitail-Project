import { walkingPoints } from './walkMath';

// Pure helpers for syncing walks to Firestore (users/{uid}/walkState/summary).
//
// The phone keeps a journal: { schemaVersion: 2, deviceId, legacyDays, contributions, goal, goals }.
// - contributions: date -> meters walked on THIS phone that day (only ever grows).
// - legacyDays: date -> meters saved by the pre-sync (v1) version of the app.
// - goal / goals: current goal and the goal for each day, each { km, at } where
//   `at` is the time it was set (0 = never edited on any phone).
// The cloud document keeps every phone's running total per day, so uploading the
// same journal twice changes nothing and two phones never overwrite each other.

export const DEFAULT_GOAL_KM = 4;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const meters = (value) => (Number.isFinite(value) && value >= 0 ? value : 0);
// Saved distances are whole metres (rounded down, so never more than was walked).
// The phone's own running total stays exact, so the parts of a metre still add up.
const wholeMeters = (value) => Math.floor(meters(value));
const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
export const validGoal = (goal) =>
  isObject(goal) && Number.isFinite(goal.km) && goal.km > 0 && Number.isFinite(goal.at);
const newer = (a, b) => (validGoal(b) && (!validGoal(a) || b.at > a.at) ? b : a);

export function newDeviceId(now = Date.now(), random = Math.random) {
  return `d_${now.toString(36)}_${random().toString(36).slice(2, 10)}`;
}

// Build a journal from the v1 storage keys so walks recorded before sync are kept.
export function journalFromLegacy({ days, goalKm, goalHistory }, deviceId) {
  const legacyDays = {};
  for (const [date, value] of Object.entries(isObject(days) ? days : {})) {
    if (DATE.test(date) && meters(value) > 0) legacyDays[date] = value;
  }
  const km = Number.isFinite(goalKm) && goalKm > 0 ? goalKm : DEFAULT_GOAL_KM;
  const history = isObject(goalHistory) ? goalHistory : {};
  const goals = {};
  for (const date of new Set([...Object.keys(legacyDays), ...Object.keys(history)])) {
    if (!DATE.test(date)) continue;
    const dayKm = Number(history[date]);
    goals[date] = { km: Number.isFinite(dayKm) && dayKm > 0 ? dayKm : km, at: 0 };
  }
  return { schemaVersion: 2, deviceId, legacyDays, contributions: {}, goal: { km, at: 0 }, goals };
}

export function validJournal(value) {
  const days = (map, valid) =>
    isObject(map) && Object.entries(map).every(([date, item]) => DATE.test(date) && valid(item));
  return (
    isObject(value) &&
    value.schemaVersion === 2 &&
    typeof value.deviceId === 'string' &&
    /^[a-zA-Z0-9_-]+$/.test(value.deviceId) &&
    validGoal(value.goal) &&
    days(value.legacyDays, (m) => Number.isFinite(m) && m >= 0) &&
    days(value.contributions, (m) => Number.isFinite(m) && m >= 0) &&
    days(value.goals, validGoal)
  );
}

// Add distance walked on this phone. The day keeps the goal it already had.
export function addDistance(journal, date, walked, dayGoal) {
  if (!(walked > 0)) return journal;
  return {
    ...journal,
    contributions: { ...journal.contributions, [date]: meters(journal.contributions[date]) + walked },
    goals: { ...journal.goals, [date]: journal.goals[date] || dayGoal || journal.goal },
  };
}

// Change the goal for today and future days. `latestAt` is the newest goal time
// seen from any phone, so this edit always wins over it.
export function changeGoal(journal, today, km, now, latestAt = 0) {
  const goal = { km, at: Math.max(now, latestAt + 1) };
  return { ...journal, goal, goals: { ...journal.goals, [today]: goal } };
}

// The Firestore rules only accept changes to today and the 2 days before (by the
// server's clock), so uploads keep the cloud's copy of every older day. Older
// distance stays on this phone instead of being rejected.
export const UPLOAD_WINDOW_DAYS = 3;

export function limitToRecentDays(remote, merged, recentDates) {
  const cloud = isObject(remote) ? remote : {};
  const cloudDays = isObject(cloud.days) ? cloud.days : {};
  const days = { ...cloudDays };
  let totalWalkingPoints = Number.isFinite(cloud.totalWalkingPoints) ? cloud.totalWalkingPoints : 0;
  for (const date of recentDates) {
    if (!isObject(merged.days[date])) continue;
    days[date] = merged.days[date];
    totalWalkingPoints +=
      merged.days[date].walkingPoints - (isObject(cloudDays[date]) ? cloudDays[date].walkingPoints || 0 : 0);
  }
  return { ...merged, days, totalWalkingPoints };
}

export function mergeWalkState(remote, journal) {
  const cloud = isObject(remote) ? remote : {};
  const days = { ...(isObject(cloud.days) ? cloud.days : {}) };
  const goal = newer(validGoal(cloud.goal) ? cloud.goal : journal.goal, journal.goal);
  const dates = new Set([
    ...Object.keys(journal.legacyDays),
    ...Object.keys(journal.contributions),
    ...Object.keys(journal.goals),
  ]);
  for (const date of dates) {
    const old = isObject(days[date]) ? days[date] : {};
    const sources = {};
    for (const [device, value] of Object.entries(isObject(old.sources) ? old.sources : {}))
      sources[device] = wholeMeters(value);
    // Running totals: a retried upload sends the same number, so max() keeps it once.
    sources[journal.deviceId] = Math.max(sources[journal.deviceId] || 0, wholeMeters(journal.contributions[date]));
    // Pre-sync distance may exist on several phones; treat it as one shared baseline.
    const legacyMeters = Math.max(wholeMeters(old.legacyMeters), wholeMeters(journal.legacyDays[date]));
    const total = legacyMeters + Object.values(sources).reduce((sum, value) => sum + value, 0);
    const dayGoal = newer(validGoal(old.goal) ? old.goal : journal.goals[date], journal.goals[date]) || goal;
    days[date] = { legacyMeters, sources, meters: total, goal: dayGoal, walkingPoints: walkingPoints(total) };
  }
  const totalWalkingPoints = Object.values(days).reduce(
    (sum, day) => sum + (isObject(day) ? walkingPoints(meters(day.meters)) : 0),
    0,
  );
  return { schemaVersion: 2, goal, days, totalWalkingPoints };
}
