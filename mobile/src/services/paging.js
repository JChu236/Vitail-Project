// Long lists (History, Rewards and the Check in list) show PAGE_SIZE items at a time. Going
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
