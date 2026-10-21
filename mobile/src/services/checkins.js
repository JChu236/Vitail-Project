import { awardPoints } from './pointsRules';
import { dayKey } from './walkMath';
import { makeReferenceCode } from './referenceCodes';

// Check-ins: vet check-ups and council registration for now (venue check-ins
// with geofencing later). The owner enters the reference number their vet or
// council gave them; the team checks it and approves it in the Firebase console
// (see POINTS_RULES.md), and the app then adds the points.
export const CHECKIN_TYPES = Object.freeze({
  vet_check: {
    label: 'Vet check-up', points: 200, limit: 'Up to twice a year',
    referenceLabel: 'VET REFERENCE NUMBER', placeholder: 'e.g. INV-20491',
    hint: "It's on your vet's invoice or receipt (invoice, transaction or consult number).",
  },
  council_registration: {
    label: 'Council registration', points: 300, limit: 'Once a year',
    referenceLabel: 'REGISTRATION NUMBER', placeholder: 'e.g. MEL-2026-1183',
    hint: "It's on your council's registration certificate, tag renewal or receipt.",
  },
});

export const CHECKIN_LABELS = {
  vet_check: 'Vet check-up', council_registration: 'Council registration', venue_checkin: 'Venue check-in',
};

// Same pattern as the Firestore rules: 3-40 letters, numbers, spaces, '/' or '-'.
const REFERENCE = /^[A-Za-z0-9][A-Za-z0-9 /-]{2,39}$/;

// Tidies what was typed: trims, single spaces, capitals.
export function normalizeReference(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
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
      return { id: checkinAwardId(c.id), type, points: CHECKIN_TYPES[type].points, at, date: dayKey(at), cycleId: c.reference };
    });
  const probe = awardPoints([...records, ...approvedSoon], { type, id: 'probe', verified: true, cycleId: `probe-${now}` }, now);
  return probe.reason ? LIMIT_MESSAGES[probe.reason] || probe.reason : null;
}

export function checkinStatusLabel(status) {
  return { pending: 'Waiting for review', approved: 'Approved', rejected: 'Not approved' }[status] || 'Waiting for review';
}
