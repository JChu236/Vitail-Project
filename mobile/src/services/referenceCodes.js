// Reference codes identify reward claims and check-ins: a 2-letter prefix for
// the kind, then 6 characters from the time and 6 random ones, e.g.
// VT8K2M4QX7P3A1. Signed-in accounts register every code in Firestore
// (codes/{code}), where the security rules refuse one that already exists, so
// each code belongs to exactly one claim or check-in.
export const CODE_PREFIXES = Object.freeze({
  claim: 'VT', // reward claim
  vet_check: 'VC', // vet check-up check-in
  council_registration: 'CR', // council registration check-in
});

// No 0/O or 1/I in the random part, so codes are easy to read out at a counter.
const RANDOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE = /^(VT|VC|CR)[0-9A-Z]{12}$/;

export function makeReferenceCode(kind, existing = [], now = Date.now(), random = Math.random) {
  const prefix = CODE_PREFIXES[kind];
  if (!prefix) throw new Error(`Unknown code kind: ${kind}`);
  const taken = new Set(existing);
  const timePart = now.toString(36).toUpperCase().padStart(6, '0').slice(-6);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let randomPart = '';
    for (let i = 0; i < 6; i += 1) randomPart += RANDOM_CHARS[Math.floor(random() * RANDOM_CHARS.length)];
    const code = `${prefix}${timePart}${randomPart}`;
    if (!taken.has(code)) return code;
  }
  throw new Error('Could not make a new reference code. Please try again.');
}

export function validReferenceCode(code) {
  return typeof code === 'string' && CODE.test(code);
}

// Thrown when a code is already registered; the caller makes a new one and retries.
export const CODE_TAKEN = 'code-taken';
