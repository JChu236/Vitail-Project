import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Walk distances are saved to the whole metre (not rounded to the 125 m that earns
// a point), so what's left over after one walk counts towards the next point on
// the next walk that day.
const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const math = await read('../src/services/walkMath.js');
const { walkingPoints } = await import(toUrl(math));
const inline = (path) => read(path).then((code) => code.replace("import { walkingPoints } from './walkMath';", math));
const { buildHistoryEntries } = await import(toUrl(await inline('../src/services/historyEntries.js')));
const { addDistance, journalFromLegacy, mergeWalkState } = await import(
  toUrl(await inline('../src/services/walkCloudState.js'))
);

const date = '2026-10-22';
const at = (h, m = 0) => new Date(2026, 9, 22, h, m).getTime();

test('a point for every full 125 m of the day, never rounded up', () => {
  assert.equal(walkingPoints(4102), 32);
  assert.equal(walkingPoints(4124.9), 32);
  assert.equal(walkingPoints(4125), 33);
  assert.equal(walkingPoints(124.99), 0);
  assert.equal(walkingPoints(125), 1);
  assert.equal(walkingPoints(5000), 40);
  assert.equal(walkingPoints(7300), 40, 'capped at 5 km a day');
});

test('saved to the whole metre; the parts of a metre still add up: 4,102.4 m then 22.6 m reaches 4,125 m', () => {
  let journal = journalFromLegacy({ days: {}, goalKm: 4 }, 'phone-1');
  journal = addDistance(journal, date, 4102.4);
  let saved = mergeWalkState({}, journal);
  assert.equal(saved.days[date].meters, 4102, 'whole metres, rounded down');
  assert.ok(Object.values(saved.days[date].sources).every(Number.isInteger));
  assert.equal(saved.days[date].walkingPoints, 32);
  // Next walk, same day: the 102.4 m left over plus 22.6 m makes the next 125 m.
  journal = addDistance(journal, date, 22.6);
  saved = mergeWalkState(saved, journal);
  assert.equal(saved.days[date].meters, 4125);
  assert.equal(saved.days[date].walkingPoints, 33);
  assert.equal(saved.totalWalkingPoints, 33);
});

test('History: each walk keeps its exact distance and gets the points it tipped over', () => {
  const walks = [
    [4102, 7],
    [23, 12],
    [100, 15],
    [25, 18],
  ].map(([meters, h]) => ({
    id: `walk:${at(h)}`,
    date,
    startedAt: at(h),
    endedAt: at(h, 30),
    seconds: 1800,
    meters,
    steps: 0,
  }));
  const dayMeters = walks.reduce((sum, w) => sum + w.meters, 0);
  const rows = buildHistoryEntries({ walkDays: { [date]: dayMeters }, walks })
    .filter((row) => row.type === 'walk')
    .sort((a, b) => a.atMs - b.atMs);
  assert.deepEqual(
    rows.map((row) => row.meters),
    [4102, 23, 100, 25],
  );
  // 4,102 → 32 · 4,125 → +1 · 4,225 → +0 · 4,250 → +1
  assert.deepEqual(
    rows.map((row) => row.points),
    [32, 1, 0, 1],
  );
  assert.equal(
    rows.reduce((sum, row) => sum + row.points, 0),
    walkingPoints(dayMeters),
  );
});
