export function normalizeDateInput(value) {
  const text = value.trim();
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
  if (match) return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  const digits = text.replace(/\D/g, '');
  if (digits.length === 8) return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
  return text;
}

export function formatDateTyping(value) {
  if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(value.trim())) return value.trim().replace(/[/.]/g, '-');
  const digits = value.replace(/\D/g, '').slice(0, 8);
  return digits.length <= 4 ? digits : digits.length <= 6 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

export function calendarDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function calendarMonth(value, today = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalizeDateInput(value));
  if (match) {
    const [, year, month, day] = match.map(Number);
    const date = new Date(year, month - 1, day);
    if (year >= 1000 && year <= 9999 && date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) return { year, month: month - 1 };
  }
  return { year: today.getFullYear(), month: today.getMonth() };
}

export function monthCells(year, month) {
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: 42 }, (_, i) => i >= first && i < first + count ? i - first + 1 : null);
}
