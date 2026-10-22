import { cafeProximity } from './rewardDistance';

// Partner cafes come from the `cafes` collection in Firestore (one document per
// cafe, shared by all accounts; see firebase/README.md). These helpers turn a
// document into what the screens show: hours, open now, distance, rewards.

// The cafe list shows this many to start with, and "Show more" adds MORE_COUNT.
export const FIRST_COUNT = 5;
export const MORE_COUNT = 3;
// Walking speed for "about N min walk" (4.8 km/h).
const WALK_M_PER_MIN = 80;

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : '');
const httpsUrl = (value) => (typeof value === 'string' && /^https:\/\/\S+$/i.test(value.trim()) ? value.trim() : null);
const validTime = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

function normalizeHours(hours) {
  if (!hours || typeof hours !== 'object') return null;
  const out = {};
  for (const day of WEEK) {
    const h = hours[day];
    out[day] = h && validTime(h.open) && validTime(h.close) && minutes(h.close) > minutes(h.open)
      ? { open: h.open, close: h.close } : null;
  }
  return out;
}

// A Firestore cafe document (or an entry in src/data/cafes.json) as the app uses
// it, or null if it's missing what's needed to show it. Rewards are a list in
// `order`, then cheapest first; ones without a whole positive price are left out.
export function normalizeCafe(id, data) {
  if (!data || typeof id !== 'string' || !text(data.name)
    || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) return null;
  const rewards = Object.entries(data.rewards && typeof data.rewards === 'object' ? data.rewards : {})
    .filter(([, r]) => r && text(r.name) && Number.isInteger(r.points) && r.points > 0)
    // Names are kept exactly as saved: claims must match them (firestore.rules).
    .map(([rewardId, r]) => ({
      id: rewardId, name: r.name, points: r.points, description: text(r.description),
      imageUrl: httpsUrl(r.imageUrl), order: Number.isFinite(r.order) ? r.order : Infinity,
    }))
    .sort((a, b) => a.order - b.order || a.points - b.points || a.name.localeCompare(b.name))
    .map(({ order, ...reward }) => reward);
  return {
    id, name: data.name, description: text(data.description), address: text(data.address),
    phone: text(data.phone), latitude: data.latitude, longitude: data.longitude,
    imageUrl: httpsUrl(data.imageUrl), hours: normalizeHours(data.hours), rewards,
    active: data.active !== false,
  };
}

// Every active cafe from a { id: data } map, e.g. the bundled list.
export function cafesFromMap(map) {
  return Object.entries(map || {}).map(([id, data]) => normalizeCafe(id, data)).filter((cafe) => cafe?.active);
}

// "7:00 am", "12:30 pm".
export function formatTime(hhmm) {
  const total = minutes(hhmm);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

// The week's hours from Monday: [{ day: 'Monday', text: '7:00 am – 4:00 pm', today }].
export function weekHours(hours, now = new Date()) {
  if (!hours) return [];
  const today = DAY_KEYS[now.getDay()];
  return WEEK.map((day) => ({
    day: DAY_NAMES[day],
    text: hours[day] ? `${formatTime(hours[day].open)} – ${formatTime(hours[day].close)}` : 'Closed',
    today: day === today,
  }));
}

// Whether the cafe is open at `now`, with a short label for the screen.
// { open: true|false|null, label }: null when hours aren't listed.
export function openStatus(hours, now = new Date()) {
  if (!hours) return { open: null, label: 'Hours not listed' };
  const todayKey = DAY_KEYS[now.getDay()];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const today = hours[todayKey];
  if (today && nowMin >= minutes(today.open) && nowMin < minutes(today.close)) {
    return { open: true, label: `Open until ${formatTime(today.close)}` };
  }
  if (today && nowMin < minutes(today.open)) return { open: false, label: `Closed · opens ${formatTime(today.open)}` };
  for (let ahead = 1; ahead <= 7; ahead += 1) {
    const key = DAY_KEYS[(now.getDay() + ahead) % 7];
    if (hours[key]) {
      const when = ahead === 1 ? 'tomorrow' : DAY_NAMES[key].slice(0, 3);
      return { open: false, label: `Closed · opens ${when} ${formatTime(hours[key].open)}` };
    }
  }
  return { open: false, label: 'Closed' };
}

// "about 6 min walk" (at least 1 minute).
export function walkingTime(meters) {
  if (!Number.isFinite(meters)) return '';
  return `about ${Math.max(1, Math.round(meters / WALK_M_PER_MIN))} min walk`;
}

// Open cafes first, then ones without hours listed (they might be open), then
// closed ones; each group nearest first. Each cafe gets its distance from `fix`
// (`proximity`, null without a location) and `status` (openStatus at `now`).
// Without a location each group is in name order.
const OPEN_RANK = (status) => (status.open === true ? 0 : status.open === null ? 1 : 2);
export function cafesByDistance(cafes, fix, now = new Date()) {
  return cafes
    .map((cafe) => ({ ...cafe, proximity: fix ? cafeProximity(cafe, fix) : null, status: openStatus(cafe.hours, now) }))
    .sort((a, b) => OPEN_RANK(a.status) - OPEN_RANK(b.status)
      || (a.proximity?.meters ?? Infinity) - (b.proximity?.meters ?? Infinity)
      || a.name.localeCompare(b.name, undefined, { numeric: true }));
}

// How many cafes to show after pressing "Show more" `presses` times.
export function visibleCafeCount(total, presses) {
  return Math.min(total, FIRST_COUNT + MORE_COUNT * Math.max(0, presses));
}

// Opens directions in Google Maps (the app if installed, otherwise the website). No key needed.
export function directionsUrl(cafe) {
  return `https://www.google.com/maps/dir/?api=1&destination=${cafe.latitude},${cafe.longitude}`;
}
