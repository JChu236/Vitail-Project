// The dog's microchip ID (15 digits, ISO 11784/11785). Optional when signing
// up, but rewards can only be claimed once the team has confirmed it. Signed-in
// accounts save it to users/{uid}/verification/microchip as 'pending'; the team
// sets it to 'verified' or 'rejected' in the Firebase console.
export const MICROCHIP_LENGTH = 15;

// Digits only, so "985 141 000 123 456" and "985-141-000-123-456" both work.
export function normalizeMicrochip(value) {
  return String(value || '').replace(/\D/g, '').slice(0, MICROCHIP_LENGTH);
}

export function validMicrochip(value) {
  return /^\d{15}$/.test(normalizeMicrochip(value)) && normalizeMicrochip(value) === String(value || '').replace(/[\s-]/g, '');
}

// "985141000123456" -> "985 141 000 123 456", easier to read and check.
export function formatMicrochip(value) {
  const digits = normalizeMicrochip(value);
  return digits.replace(/(\d{3})(?=\d)/g, '$1 ');
}

// What the owner sees for each state.
export const MICROCHIP_STATUS = Object.freeze({
  none: 'Not added',
  pending: 'Pending',
  verified: 'Confirmed',
  rejected: 'Not confirmed',
  guest: 'Sign in to verify',
});

export function microchipStatusLabel(status) {
  return MICROCHIP_STATUS[status] || MICROCHIP_STATUS.none;
}

// Rewards are unlocked only once the microchip is confirmed.
export const rewardsUnlocked = (microchip) => microchip?.status === 'verified';
