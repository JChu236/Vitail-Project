const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Display-only grouping: preserve saved timestamps and use the device's calendar day.
export function historyDay(timestamp) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return { key: 'unknown', label: 'Unknown date' };
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = String(date.getDate()).padStart(2, '0');
  return { key: `${year}-${String(month + 1).padStart(2, '0')}-${day}`, label: `${year} ${MONTHS[month]} ${day}` };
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
