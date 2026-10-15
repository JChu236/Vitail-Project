export const DAILY_CAP_METERS = 5000;
export function dayKey(time = Date.now()) {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function walkingPoints(meters) {
  return Math.min(5, Math.floor(Math.max(0, meters) / 1000)) * 8;
}
// Consecutive days the daily goal was met, ending today — or ending yesterday
// while today is still open, so an unwalked morning doesn't show the streak as
// broken. goalKmFor(date) gives the goal that applied on that date.
export function walkStreak(days, goalKmFor, today = dayKey()) {
  const [y, m, d] = today.split('-').map(Number);
  const active = (offset) => {
    const date = dayKey(new Date(y, m - 1, d - offset).getTime());
    return (days[date] || 0) >= goalKmFor(date) * 1000;
  };
  const todayActive = active(0);
  let streak = todayActive ? 1 : 0;
  for (let offset = 1; active(offset); offset++) streak++;
  return { streak, todayActive };
}
export function distanceMeters(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.latitude - a.latitude) * rad / 2) ** 2
    + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad)
    * Math.sin((b.longitude - a.longitude) * rad / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function validFix(fix, now = Date.now()) {
  const c = fix?.coords;
  return c && Number.isFinite(c.latitude) && Math.abs(c.latitude) <= 90
    && Number.isFinite(c.longitude) && Math.abs(c.longitude) <= 180
    && Number.isFinite(c.accuracy) && c.accuracy >= 0 && c.accuracy <= 30
    && Number.isFinite(fix.timestamp) && Math.abs(now - fix.timestamp) <= 30000;
}
// Ignore GPS jitter; reset the anchor after gaps or implausible walking speeds.
export function measureSegment(previous, next) {
  if (!previous) return { meters: 0, anchor: next };
  const seconds = (next.timestamp - previous.timestamp) / 1000;
  if (seconds <= 0) return { meters: 0, anchor: previous };
  const meters = distanceMeters(previous.coords, next.coords);
  if (seconds > 30 || dayKey(previous.timestamp) !== dayKey(next.timestamp) || meters / seconds > 3.5) {
    return { meters: 0, anchor: next };
  }
  // Accuracy is an uncertainty radius, not a minimum distance to walk. Using it
  // as the threshold delayed updates by 10–30 m even with one fix per second.
  // A reported stationary speed suppresses drift; retain a small jitter floor
  // on devices that do not provide speed.
  if (Number.isFinite(next.coords.speed) && next.coords.speed >= 0 && next.coords.speed < 0.3) {
    return { meters: 0, anchor: next };
  }
  const threshold = 1.2;
  return meters < threshold ? { meters: 0, anchor: previous } : { meters, anchor: next };
}
