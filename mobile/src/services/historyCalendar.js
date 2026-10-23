// Dates are typed and shown Australian-style (DD/MM/YYYY). Internally the calendar
// and filters work with ISO dates (YYYY-MM-DD); toIsoDate / fromIsoDate convert.

const DISPLAY = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

// Tidies a finished entry: "1/2/2026", "1-2-2026" or "01022026" -> "01/02/2026".
// Impossible dates (e.g. 30/02/2026) are left for the filter to reject.
export function normalizeDateInput(value) {
  const text = value.trim();
  const match = DISPLAY.exec(text);
  if (match) return `${match[1].padStart(2, '0')}/${match[2].padStart(2, '0')}/${match[3]}`;
  const digits = text.replace(/\D/g, '');
  if (digits.length === 8) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  return text;
}

// Adds the slashes while typing: "2110" -> "21/10", "21102026" -> "21/10/2026".
export function formatDateTyping(value) {
  if (DISPLAY.test(value.trim())) return value.trim().replace(/[.-]/g, '/');
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

// "21/10/2026" -> "2026-10-21"; anything that isn't a real DD/MM/YYYY date -> ''.
export function toIsoDate(value) {
  const match = DISPLAY.exec(normalizeDateInput(value));
  if (!match) return '';
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  if (year < 1000 || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
  return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
}

// "2026-10-21" -> "21/10/2026".
export function fromIsoDate(iso) {
  const match = ISO.exec(iso || '');
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

export function calendarDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// The month to show in the calendar: the typed date's month if it's real, otherwise this month.
export function calendarMonth(value, today = new Date()) {
  const match = ISO.exec(toIsoDate(value) || value);
  if (match) {
    const [, year, month, day] = match.map(Number);
    const date = new Date(year, month - 1, day);
    if (
      year >= 1000 &&
      year <= 9999 &&
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
    )
      return { year, month: month - 1 };
  }
  return { year: today.getFullYear(), month: today.getMonth() };
}

export function monthCells(year, month) {
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: 42 }, (_, i) => (i >= first && i < first + count ? i - first + 1 : null));
}
