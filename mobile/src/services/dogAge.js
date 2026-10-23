// A dog's age comes from its birthday (saved as an ISO date, YYYY-MM-DD) and is
// counted in whole months, rounded down.

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_AGE_YEARS = 30;

function parseIso(iso) {
  const match = ISO.exec(iso || '');
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month: month - 1, day };
}

export function todayIso(today = new Date()) {
  const pad = (v) => String(v).padStart(2, '0');
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
}

// Whole months since the birthday. A birthday on the 31st (or 29 Feb) ticks over
// on the last day of shorter months. Null if the birthday isn't a real date.
export function ageInMonths(birthdayIso, today = new Date()) {
  const birth = parseIso(birthdayIso);
  if (!birth) return null;
  let months = (today.getFullYear() - birth.year) * 12 + (today.getMonth() - birth.month);
  const daysThisMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  if (today.getDate() < Math.min(birth.day, daysThisMonth)) months -= 1;
  return Math.max(0, months);
}

// "2 years 3 months", "1 year", "5 months", "Under 1 month".
export function formatDogAge(months) {
  if (!Number.isFinite(months) || months < 0) return '—';
  const years = Math.floor(months / 12);
  const rest = Math.floor(months % 12);
  if (years === 0 && rest === 0) return 'Under 1 month';
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (rest) parts.push(`${rest} ${rest === 1 ? 'month' : 'months'}`);
  return parts.join(' ');
}

// '' when the birthday is fine, otherwise a message to show.
export function birthdayError(birthdayIso, today = new Date()) {
  const birth = parseIso(birthdayIso);
  if (!birth) return 'Enter a real birthday as DD/MM/YYYY.';
  if (birthdayIso > todayIso(today)) return "The birthday can't be in the future.";
  if (today.getFullYear() - birth.year > MAX_AGE_YEARS)
    return `The birthday can't be more than ${MAX_AGE_YEARS} years ago.`;
  return '';
}
