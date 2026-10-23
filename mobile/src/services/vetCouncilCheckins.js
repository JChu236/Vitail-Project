import { awardPoints } from './pointsRules';
import { dayKey } from './walkMath';
import { makeReferenceCode } from './referenceCodes';

// Check-ins: vet check-ups and council registration for now (venue check-ins
// with geofencing later). The owner enters the reference number their vet or
// council gave them; the team checks it and approves it in the Firebase console
// (see POINTS_RULES.md), and the app then adds the points.
export const CHECKIN_TYPES = Object.freeze({
  vet_check: {
    label: 'Vet check-up',
    points: 200,
    limit: 'Up to twice a year',
    referenceLabel: 'VET REFERENCE NUMBER',
    placeholder: 'e.g. INV-20491',
    hint: "It's on your vet's invoice or receipt (invoice, transaction or consult number).",
  },
  council_registration: {
    label: 'Council registration',
    points: 300,
    limit: 'Once a year',
    referenceLabel: 'REGISTRATION NUMBER',
    placeholder: 'e.g. MEL-2026-1183',
    hint: "It's on your council's registration certificate, tag renewal or receipt.",
  },
});

export const CHECKIN_LABELS = {
  vet_check: 'Vet check-up',
  council_registration: 'Council registration',
  venue_checkin: 'Venue check-in',
};

// Same pattern as the Firestore rules: 3-40 letters, numbers, spaces, '/' or '-'.
const REFERENCE = /^[A-Za-z0-9][A-Za-z0-9 /-]{2,39}$/;

// Tidies what was typed: trims, single spaces, capitals.
export function normalizeReference(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

export function validReference(value) {
  return REFERENCE.test(normalizeReference(value));
}

// Each check-in's ID is its own reference code: VC… for vet check-ups, CR… for
// council registration (see referenceCodes.js). It's shown to the owner and
// registered in Firestore so no two check-ins share one.
export function makeCheckinId(type, existing = [], now = Date.now()) {
  return makeReferenceCode(type, existing, now);
}

export const checkinAwardId = (checkinId) => `checkin:${checkinId}`;

const LIMIT_MESSAGES = {
  'Annual vet check cap reached': "You've already had 2 vet check-ups rewarded this year.",
  'Wait at least 60 days between vet checks': 'Vet check-ups need to be at least 60 days apart to earn points.',
  'Annual registration cap reached': 'Council registration has already been rewarded this year.',
};

// Why a new check-in of this type can't be sent right now, or null if it can.
export function checkinBlockReason(type, checkins, records, now = Date.now()) {
  if (!CHECKIN_TYPES[type]) return 'Unknown check-in.';
  const label = CHECKIN_TYPES[type].label.toLowerCase();
  if (checkins.some((c) => c.type === type && c.status === 'pending')) {
    return `Your ${label} is waiting for review. You can send another once it's checked.`;
  }
  // Approved but not yet added counts as rewarded.
  const awarded = new Set(records.map((r) => r.id));
  const approvedSoon = checkins
    .filter((c) => c.type === type && c.status === 'approved' && !awarded.has(checkinAwardId(c.id)))
    .map((c) => {
      const at = Number.isFinite(c.submittedAt) ? c.submittedAt : now;
      return {
        id: checkinAwardId(c.id),
        type,
        points: CHECKIN_TYPES[type].points,
        at,
        date: dayKey(at),
        cycleId: c.reference,
      };
    });
  const probe = awardPoints(
    [...records, ...approvedSoon],
    { type, id: 'probe', verified: true, cycleId: `probe-${now}` },
    now,
  );
  return probe.reason ? LIMIT_MESSAGES[probe.reason] || probe.reason : null;
}

// When a check-in of this type can be claimed again, if a limit (yearly cap, 60
// days between vet checks) is what's stopping it now: { at, days } with `at` the
// start of that day. Null if it can be sent now, or if one is waiting for review.
export function nextCheckinDate(type, checkins, records, now = Date.now()) {
  if (!CHECKIN_TYPES[type] || checkins.some((c) => c.type === type && c.status === 'pending')) return null;
  if (!checkinBlockReason(type, checkins, records, now)) return null;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  for (let days = 1; days <= 400; days += 1) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + days);
    // Allowed from the start of that day, so it's open all day.
    if (!checkinBlockReason(type, checkins, records, day.getTime())) return { at: day.getTime(), days };
  }
  return null;
}

// "Claim again in 45 days · 6 Dec 2026" (or "tomorrow").
export function nextCheckinLabel(next) {
  if (!next) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = new Date(next.at);
  const when = next.days === 1 ? 'tomorrow' : `in ${next.days} days`;
  return `Claim again ${when} · ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function checkinStatusLabel(status) {
  return (
    { pending: 'Waiting for review', approved: 'Approved', rejected: 'Not approved' }[status] || 'Waiting for review'
  );
}
