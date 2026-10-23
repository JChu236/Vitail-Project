// History filter: an optional date range (DD/MM/YYYY) and an optional points range
// for either points earned (walks, bonuses) or points spent (reward claims).
// `kind` is null (any), 'earned' or 'spent' — only one at a time.
export const EMPTY_HISTORY_RANGE = { from: '', to: '', kind: null, min: 0, max: null };

// Top of the points slider: the balance rounded up to the next 100, and never below 1000.
export const SLIDER_FLOOR = 1000;
export function sliderMax(balance) {
  const rounded = Math.ceil(Math.max(0, Number(balance) || 0) / 100) * 100;
  return Math.max(SLIDER_FLOOR, rounded);
}

function dateBoundary(value, end) {
  if (!value.trim()) return null;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) throw new Error('Use DD/MM/YYYY for dates, e.g. 21/10/2026.');
  const [, day, month, year] = match.map(Number);
  if (year < 1000 || year > 9999) throw new Error('Enter a valid date.');
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
    throw new Error('Enter a valid calendar date.');
  if (end) date.setDate(date.getDate() + 1);
  return date.getTime();
}

export function compileHistoryRange(input) {
  const from = dateBoundary(input.from, false);
  const toExclusive = dateBoundary(input.to, true);
  if (from !== null && toExclusive !== null && from >= toExclusive)
    throw new Error('Start date must be on or before end date.');
  const kind = input.kind === 'earned' || input.kind === 'spent' ? input.kind : null;
  const min = Number.isFinite(input.min) ? input.min : 0;
  const max = Number.isFinite(input.max) ? input.max : Infinity;
  if (min > max) throw new Error('Minimum points must not exceed maximum points.');
  return { from, toExclusive, kind, min, max };
}

// The points an entry earned or spent, as a positive number.
function entryPoints(entry) {
  // Check-ins only count once their points have been added.
  if (entry.type === 'walk' || entry.type === 'bonus' || entry.type === 'checkin') return entry.points;
  if (entry.type === 'claim') return entry.cost;
  return null;
}

export function matchesHistoryRange(entry, range) {
  if (range.from !== null || range.toExclusive !== null) {
    if (!Number.isFinite(entry.atMs)) return false;
    if (range.from !== null && entry.atMs < range.from) return false;
    if (range.toExclusive !== null && entry.atMs >= range.toExclusive) return false;
  }
  if (range.kind) {
    const isSpend = entry.type === 'claim';
    if ((range.kind === 'spent') !== isSpend) return false;
    // Imported claims may lack a recorded cost. Never fabricate a zero-point transaction.
    const points = entryPoints(entry);
    if (!Number.isFinite(points) || points < range.min || points > range.max) return false;
  }
  return true;
}

export function rangeIsActive(range) {
  return range.from.trim() !== '' || range.to.trim() !== '' || range.kind !== null;
}
