import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const math = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const source = (await readFile(new URL('../src/services/walkCloudState.js', import.meta.url), 'utf8')).replace(
  "import { walkingPoints } from './walkMath';",
  math,
);
const { addDistance, changeGoal, journalFromLegacy, limitToRecentDays, mergeWalkState, newDeviceId, validJournal } =
  await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const date = '2026-10-21';
const journal = (deviceId, meters = 0) =>
  addDistance(journalFromLegacy({ days: {}, goalKm: 4, goalHistory: {} }, deviceId), date, meters);

test('a retried upload does not count the same walk twice', () => {
  const phone = journal('phoneA', 2500);
  const once = mergeWalkState({}, phone);
  const twice = mergeWalkState(once, phone);
  assert.equal(twice.days[date].meters, 2500);
  assert.equal(twice.totalWalkingPoints, 20, '2.5 km once, not 5 km');
});

test('two phones add their distance instead of overwriting each other', () => {
  const afterA = mergeWalkState({}, journal('phoneA', 3000));
  const afterB = mergeWalkState(afterA, journal('phoneB', 1500));
  assert.equal(afterB.days[date].meters, 4500);
  // Uploading phone A again later must not drop phone B.
  assert.equal(mergeWalkState(afterB, journal('phoneA', 3000)).days[date].meters, 4500);
});

test('the daily cap applies after combining phones', () => {
  const merged = mergeWalkState(mergeWalkState({}, journal('phoneA', 5000)), journal('phoneB', 5000));
  assert.equal(merged.days[date].meters, 10000);
  assert.equal(merged.days[date].walkingPoints, 40);
});

test('a phone only ever raises its own running total', () => {
  const later = journal('phoneA', 4000);
  const cloud = mergeWalkState({}, later);
  // An older, smaller total (e.g. a delayed retry) cannot lower the cloud value.
  assert.equal(mergeWalkState(cloud, { ...later, contributions: { [date]: 1000 } }).days[date].meters, 4000);
});

test('v1 walks migrate as one shared baseline', () => {
  const legacy = journalFromLegacy({ days: { [date]: 1200, bad: 5 }, goalKm: 3, goalHistory: { [date]: 2 } }, 'phoneA');
  assert.ok(validJournal(legacy));
  assert.deepEqual(legacy.legacyDays, { [date]: 1200 });
  assert.deepEqual(legacy.goal, { km: 3, at: 0 });
  assert.deepEqual(legacy.goals[date], { km: 2, at: 0 });
  // The same v1 data on a second phone is not added again.
  const merged = mergeWalkState(mergeWalkState({}, legacy), { ...legacy, deviceId: 'phoneB' });
  assert.equal(merged.days[date].meters, 1200);
});

test('the latest goal change wins in either upload order', () => {
  const older = changeGoal(journal('phoneA'), date, 2, 1000);
  const newer = changeGoal(journal('phoneB'), date, 5, 2000);
  assert.equal(mergeWalkState(mergeWalkState({}, older), newer).goal.km, 5);
  assert.equal(mergeWalkState(mergeWalkState({}, newer), older).goal.km, 5);
  assert.equal(mergeWalkState(mergeWalkState({}, newer), older).days[date].goal.km, 5);
});

test('a goal edit always beats the newest goal already seen', () => {
  const edited = changeGoal(journal('phoneA'), date, 3, 1000, 5000);
  assert.equal(edited.goal.at, 5001);
});

test('a day keeps the goal it had when the walk started', () => {
  const walked = addDistance(journal('phoneA'), date, 500, { km: 2, at: 7 });
  assert.deepEqual(addDistance(walked, date, 500, { km: 9, at: 8 }).goals[date], { km: 2, at: 7 });
  assert.equal(addDistance(walked, date, 0), walked);
});

test('malformed cloud data is ignored instead of breaking totals', () => {
  const merged = mergeWalkState(
    { goal: 'x', days: { [date]: { sources: { phoneB: -5, phoneC: 'a' }, legacyMeters: NaN } } },
    journal('phoneA', 1000),
  );
  assert.equal(merged.days[date].meters, 1000);
  assert.equal(merged.goal.km, 4);
});

test('saved journals are validated before use', () => {
  const good = journal(
    newDeviceId(1, () => 0.5),
    100,
  );
  assert.ok(validJournal(good));
  assert.ok(!validJournal({ ...good, deviceId: 'bad id' }));
  assert.ok(!validJournal({ ...good, contributions: { [date]: -1 } }));
  assert.ok(!validJournal({ ...good, goal: { km: 0, at: 0 } }));
  assert.ok(!validJournal(null));
});

test('uploads only change today and the 2 days before; older days keep the cloud copy', () => {
  const cloud = {
    days: { '2026-10-01': { meters: 5000, walkingPoints: 40 }, '2026-10-20': { meters: 1000, walkingPoints: 8 } },
    totalWalkingPoints: 48,
  };
  const local = journalFromLegacy(
    { days: { '2026-10-01': 9000, '2026-09-30': 5000 }, goalKm: 4, goalHistory: {} },
    'phoneA',
  );
  const merged = mergeWalkState(cloud, addDistance(local, '2026-10-21', 2500));
  const upload = limitToRecentDays(cloud, merged, ['2026-10-21', '2026-10-20', '2026-10-19']);
  assert.deepEqual(upload.days['2026-10-01'], cloud.days['2026-10-01'], 'old cloud day untouched');
  assert.equal(upload.days['2026-09-30'], undefined, 'old day only on this phone is not uploaded');
  assert.equal(upload.days['2026-10-21'].walkingPoints, 20);
  assert.equal(upload.totalWalkingPoints, 48 + 20, 'total moves only by the recent changes');
});
