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

export function groupHistoryRows(records) {
  const sorted = records.slice().sort((a, b) => {
    const aTime = Number.isFinite(a.atMs) ? a.atMs : -Infinity;
    const bTime = Number.isFinite(b.atMs) ? b.atMs : -Infinity;
    return aTime === bTime ? 0 : bTime > aTime ? 1 : -1;
  });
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
