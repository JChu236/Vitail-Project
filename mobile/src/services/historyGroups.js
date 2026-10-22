const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Display-only grouping: preserve saved timestamps and use the device's calendar day.
// Headings are Australian-style, e.g. "Tue 21 Oct 2026".
export function historyDay(timestamp) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return { key: 'unknown', label: 'Unknown date' };
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  return {
    key: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    label: `${WEEKDAYS[date.getDay()]} ${day} ${MONTHS[month]} ${year}`,
  };
}

// Newest first; records without a time go last.
export function newestFirst(records) {
  return records.slice().sort((a, b) => {
    const aTime = Number.isFinite(a.atMs) ? a.atMs : -Infinity;
    const bTime = Number.isFinite(b.atMs) ? b.atMs : -Infinity;
    return aTime === bTime ? 0 : bTime > aTime ? 1 : -1;
  });
}

// Long lists (History, the Check in list) show PAGE_SIZE items at a time. Going
// down moves by PAGE_SIZE and going up moves back. The last page is always a
// full PAGE_SIZE: if fewer are left, it also includes the ones just before them.
// `start` is where the page starts (0 = the top of the list). Returns
// { items, start, total, nextStart, prevStart } (null when there's nowhere to go).
export const PAGE_SIZE = 10;
export function pageOf(list, start = 0, size = PAGE_SIZE) {
  const lastStart = Math.max(0, list.length - size);
  const from = Math.min(Math.max(0, start), lastStart);
  return {
    items: list.slice(from, from + size),
    start: from,
    total: list.length,
    nextStart: from < lastStart ? Math.min(from + size, lastStart) : null,
    // Back to the page before (from the shifted last page, the one just before it).
    prevStart: from > 0 ? (from % size ? Math.floor(from / size) * size : from - size) : null,
  };
}

// History: newest first; "Show older" goes down, "Show newer" back up.
export function historyPage(records, start = 0, size = PAGE_SIZE) {
  const page = pageOf(newestFirst(records), start, size);
  return { records: page.items, start: page.start, total: page.total, olderStart: page.nextStart, newerStart: page.prevStart };
}

export function groupHistoryRows(records) {
  const sorted = newestFirst(records);
  const rows = [];
  let previousDay;
  for (const record of sorted) {
    const day = historyDay(record.atMs);
    if (day.key !== previousDay) {
      rows.push({ id: `date:${day.key}`, type: 'date-heading', label: day.label });
      previousDay = day.key;
    }
    rows.push(record);
  }
  return rows;
}
