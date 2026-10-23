import { distanceMeters } from './walkMath';
import { normalizeHours } from './cafes';

// Check-in places: dog parks (and any other places) from the `places` collection,
// plus every partner cafe and restaurant from `cafes` (see checkInPlaces). Both
// are in Firestore, shared by all accounts; see firebase/README.md.
// To check in you stay inside a place's area (its geofence) for a while; how
// long depends on the kind of place. firestore.rules checks the same times
// against the server's clock (users/{uid}/visits/{placeId}).

export const PLACE_TYPES = Object.freeze({
  dog_park: { label: 'Dog park', plural: 'Dog parks', icon: 'leaf-outline', minutes: 5, radius: 150 },
  restaurant: { label: 'Restaurant', plural: 'Restaurants', icon: 'restaurant-outline', minutes: 20, radius: 80 },
  cafe: { label: 'Cafe', plural: 'Cafes', icon: 'cafe-outline', minutes: 10, radius: 80 },
});
// Dog parks vary in size, so each sets its own area (`radius`, 150 m if not
// set); restaurants and cafes all use 80 m.
const SIZED_BY_PLACE = new Set(['dog_park']);
export const CHECKIN_POINTS = 12;
// Readings less precise than this can't tell whether you're inside a place.
export const GEOFENCE_MAX_ACCURACY_M = 60;
// Readings at least this far apart (e.g. the app was closed for a while) start
// the timer again, because we can't tell whether you left in between.
export const VISIT_GAP_MS = 30 * 60 * 1000;

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : '');
const httpsUrl = (value) => (typeof value === 'string' && /^https:\/\/\S+$/i.test(value.trim()) ? value.trim() : null);

// A Firestore place document as the app uses it, or null if it can't be shown.
export function normalizePlace(id, data) {
  if (
    !data ||
    typeof id !== 'string' ||
    !text(data.name) ||
    !PLACE_TYPES[data.type] ||
    !Number.isFinite(data.latitude) ||
    !Number.isFinite(data.longitude)
  )
    return null;
  const radius =
    SIZED_BY_PLACE.has(data.type) && Number.isFinite(data.radius) && data.radius >= 20 && data.radius <= 1000
      ? data.radius
      : PLACE_TYPES[data.type].radius;
  return {
    id,
    name: data.name,
    type: data.type,
    description: text(data.description),
    address: text(data.address),
    imageUrl: httpsUrl(data.imageUrl),
    // Optional name for the kind of place shown in the app, e.g. "Dog beach" (still a dog park's stay).
    label: text(data.label),
    // The partner venue (cafes/) with this place's rewards, if it isn't the one with the same ID.
    venueId: text(data.venueId) || null,
    latitude: data.latitude,
    longitude: data.longitude,
    radius,
    // Dog parks are public, so open all the time unless the team sets hours (e.g. a gated park).
    ...(data.alwaysOpen === true || (data.type === 'dog_park' && !data.hours)
      ? { alwaysOpen: true, hours: null }
      : { alwaysOpen: false, hours: normalizeHours(data.hours) }),
    active: data.active !== false,
  };
}

export function placesFromMap(map) {
  return Object.entries(map || {})
    .map(([id, data]) => normalizePlace(id, data))
    .filter((place) => place?.active);
}

// A partner venue (cafes/: cafes and restaurants with rewards) as a check-in
// place, so every partner can be checked in at too.
export function venueAsPlace(venue) {
  return {
    id: venue.id,
    name: venue.name,
    type: venue.type === 'restaurant' ? 'restaurant' : 'cafe',
    description: venue.description,
    address: venue.address,
    imageUrl: venue.imageUrl,
    latitude: venue.latitude,
    longitude: venue.longitude,
    radius: PLACE_TYPES[venue.type === 'restaurant' ? 'restaurant' : 'cafe'].radius,
    alwaysOpen: false,
    hours: venue.hours,
    venueId: venue.id,
    active: venue.active,
  };
}

// Everything to check in at: the partner venues plus the places list (dog parks,
// and any other cafes or restaurants). A partner wins over a place with the same ID.
export function checkInPlaces(places, venues) {
  const partners = venues.filter((v) => v.active).map(venueAsPlace);
  const ids = new Set(partners.map((p) => p.id));
  return [...places.filter((p) => !ids.has(p.id)), ...partners];
}

// "Dog park", "Dog beach", "Cafe", …: the place's own label if it has one.
export const placeLabel = (place) => place.label || PLACE_TYPES[place.type]?.label || 'Place';

// The partner venue offering rewards at this place, if any: the one named in
// `venueId`, or else the one with the same ID. Dog parks have no rewards.
export function rewardsVenueFor(place, venues) {
  if (!place || place.type === 'dog_park') return null;
  const venue = venues.find((v) => v.id === (place.venueId || place.id));
  return venue?.active && venue.rewards.length ? venue : null;
}

// Whether a reading is inside the place's area: { inside, meters, imprecise }.
// An imprecise reading is never inside (and doesn't end a visit either).
export function geofence(place, fix) {
  const c = fix?.coords;
  if (!c || !Number.isFinite(c.latitude) || !Number.isFinite(c.longitude)) return null;
  const meters = distanceMeters(c, place);
  const imprecise = !(Number.isFinite(c.accuracy) && c.accuracy <= GEOFENCE_MAX_ACCURACY_M);
  return { meters, inside: !imprecise && meters <= place.radius, imprecise };
}

// Updates the visits ({ placeId: { arrivedAt, lastSeen } }) with a new reading.
// Arriving starts a visit, staying keeps it, and leaving (a precise reading
// outside) ends it. Returns { visits, arrived: [placeIds that just started] }.
export function updateVisits(visits, places, fix, now = Date.now()) {
  const next = { ...visits };
  const arrived = [];
  for (const place of places) {
    const fence = geofence(place, fix);
    if (!fence || fence.imprecise) continue;
    const visit = next[place.id];
    if (fence.inside) {
      if (visit && now - visit.lastSeen <= VISIT_GAP_MS) next[place.id] = { ...visit, lastSeen: now };
      else {
        next[place.id] = { arrivedAt: now, lastSeen: now };
        arrived.push(place.id);
      }
    } else if (visit) {
      delete next[place.id];
    }
  }
  // Forget places no longer listed.
  for (const id of Object.keys(next)) if (!places.some((p) => p.id === id)) delete next[id];
  return { visits: next, arrived };
}

// What to show for one place:
//  'done'    checked in here today
//  'used'    already checked in somewhere else today (one check-in a day)
//  'closed'  closed right now
//  'away'    not inside its area (`meters` away, or unknown without a location)
//  'waiting' inside, `remainingMs` to go
//  'ready'   inside long enough: can check in
export function checkInState(place, { fix, visit, open, checkedInToday, now = Date.now() }) {
  if (checkedInToday === place.id) return { kind: 'done' };
  if (checkedInToday) return { kind: 'used' };
  if (open === false) return { kind: 'closed' };
  const fence = geofence(place, fix);
  if (!fence?.inside || !visit) return { kind: 'away', meters: fence?.meters ?? null, imprecise: !!fence?.imprecise };
  const needed = PLACE_TYPES[place.type].minutes * 60000;
  const remainingMs = Math.max(0, visit.arrivedAt + needed - now);
  return remainingMs > 0 ? { kind: 'waiting', remainingMs, progress: 1 - remainingMs / needed } : { kind: 'ready' };
}

// "4:05" (minutes:seconds), rounding up so it never shows 0:00 while waiting.
export function formatRemaining(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
