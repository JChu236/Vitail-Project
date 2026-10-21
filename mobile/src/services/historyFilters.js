export const EMPTY_HISTORY_RANGE = { from: '', to: '', minPoints: '', maxPoints: '' };

function dateBoundary(value, end) {
  if (!value.trim()) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) throw new Error('Use YYYY-MM-DD for dates.');
  const [, year, month, day] = match.map(Number);
  if (year < 1000 || year > 9999) throw new Error('Enter a valid date.');
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) throw new Error('Enter a valid calendar date.');
  if (end) date.setDate(date.getDate() + 1);
  return date.getTime();
}

function pointsBoundary(value) {
  const input = value.trim();
  if (!input) return null;
  if (!/^[+-]?\d+$/.test(input) || !Number.isSafeInteger(Number(input))) throw new Error('Points must be whole numbers, e.g. -20 or 8.');
  return Number(input);
}

export function compileHistoryRange(input) {
  const from = dateBoundary(input.from, false);
  const toExclusive = dateBoundary(input.to, true);
  const minPoints = pointsBoundary(input.minPoints);
  const maxPoints = pointsBoundary(input.maxPoints);
  if (from !== null && toExclusive !== null && from >= toExclusive) throw new Error('Start date must be on or before end date.');
  if (minPoints !== null && maxPoints !== null && minPoints > maxPoints) throw new Error('Minimum points must not exceed maximum points.');
  return { from, toExclusive, minPoints, maxPoints };
}

export function matchesHistoryRange(entry, range) {
  if (range.from !== null || range.toExclusive !== null) {
    if (!Number.isFinite(entry.atMs)) return false;
    if (range.from !== null && entry.atMs < range.from) return false;
    if (range.toExclusive !== null && entry.atMs >= range.toExclusive) return false;
  }
  if (range.minPoints !== null || range.maxPoints !== null) {
    // Imported claims lack a recorded cost. Never fabricate a zero-point transaction.
    const points = entry.type === 'walk' || entry.type === 'bonus' ? entry.points : entry.type === 'claim' ? -entry.cost : null;
    if (!Number.isFinite(points)) return false;
    if (range.minPoints !== null && points < range.minPoints) return false;
    if (range.maxPoints !== null && points > range.maxPoints) return false;
  }
  return true;
}
