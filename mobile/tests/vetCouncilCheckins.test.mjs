import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const math = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const mathUrl = toUrl(math);
const rules = (await readFile(new URL('../src/services/pointsRules.js', import.meta.url), 'utf8')).replace(
  "'./walkMath'",
  JSON.stringify(mathUrl),
);
const rulesUrl = toUrl(rules);
const codesUrl = toUrl(await readFile(new URL('../src/services/referenceCodes.js', import.meta.url), 'utf8'));
const source = (await readFile(new URL('../src/services/vetCouncilCheckins.js', import.meta.url), 'utf8'))
  .replace("'./pointsRules'", JSON.stringify(rulesUrl))
  .replace("'./walkMath'", JSON.stringify(mathUrl))
  .replace("'./referenceCodes'", JSON.stringify(codesUrl));
const {
  CHECKIN_TYPES,
  normalizeReference,
  validReference,
  makeCheckinId,
  checkinAwardId,
  checkinBlockReason,
  checkinStatusLabel,
  nextCheckinDate,
  nextCheckinLabel,
} = await import(toUrl(source));
const { awardPoints } = await import(rulesUrl);
const { dayKey } = await import(mathUrl);

const at = (month, day, year = 2026) => new Date(year, month - 1, day, 12).getTime();
const award = (type, id, time, extra = {}) => ({
  id,
  type,
  points: CHECKIN_TYPES[type].points,
  at: time,
  date: dayKey(time),
  ...extra,
});

test('vet check-ups pay 200 and council registration 300', () => {
  assert.equal(CHECKIN_TYPES.vet_check.points, 200);
  assert.equal(CHECKIN_TYPES.council_registration.points, 300);
});

test('reference numbers are tidied and must be 3-40 letters, numbers, spaces, / or -', () => {
  assert.equal(normalizeReference('  inv   20491 '), 'INV 20491');
  for (const ok of ['INV-20491', 'mel 2026/1183', 'abc', 'A'.repeat(40)]) assert.equal(validReference(ok), true, ok);
  for (const bad of ['', 'ab', 'A'.repeat(41), '<script>', '-abc', 'inv#1', null])
    assert.equal(validReference(bad), false, String(bad));
});

test('each check-in gets its own reference code: VC for vet, CR for council', () => {
  assert.match(makeCheckinId('vet_check'), /^VC[0-9A-Z]{12}$/);
  assert.match(makeCheckinId('council_registration'), /^CR[0-9A-Z]{12}$/);
  const a = makeCheckinId('vet_check');
  assert.notEqual(makeCheckinId('vet_check', [a]), a);
  assert.equal(checkinAwardId('VC8K2M4QX7P3A1'), 'checkin:VC8K2M4QX7P3A1');
});

test('only one check-in of each type can wait for review at a time', () => {
  const pending = [{ id: 'vet-1', type: 'vet_check', status: 'pending', reference: 'INV-1', submittedAt: at(3, 1) }];
  assert.match(checkinBlockReason('vet_check', pending, [], at(3, 2)), /waiting for review/);
  assert.equal(checkinBlockReason('council_registration', pending, [], at(3, 2)), null);
  assert.equal(checkinBlockReason('vet_check', [{ ...pending[0], status: 'rejected' }], [], at(3, 2)), null);
});

test('vet check-ups: 60 days apart and at most twice a year, counting approved ones not yet added', () => {
  const first = [award('vet_check', 'checkin:vet-1', at(1, 10))];
  assert.match(checkinBlockReason('vet_check', [], first, at(2, 1)), /60 days apart/);
  assert.equal(checkinBlockReason('vet_check', [], first, at(4, 1)), null);
  const two = [...first, award('vet_check', 'checkin:vet-2', at(4, 1))];
  assert.match(checkinBlockReason('vet_check', [], two, at(9, 1)), /2 vet check-ups/);
  const approvedNotAdded = [
    { id: 'vet-2', type: 'vet_check', status: 'approved', reference: 'INV-2', submittedAt: at(4, 1) },
  ];
  assert.match(checkinBlockReason('vet_check', approvedNotAdded, first, at(9, 1)), /2 vet check-ups/);
});

test('council registration: once a calendar year', () => {
  const done = [award('council_registration', 'checkin:council-1', at(2, 1), { cycleId: 'MEL-1' })];
  assert.match(checkinBlockReason('council_registration', [], done, at(11, 1)), /already been rewarded this year/);
  assert.equal(checkinBlockReason('council_registration', [], done, at(1, 5, 2027)), null);
});

test('an approved check-in becomes one award with its check-in ID', () => {
  const event = { type: 'vet_check', id: checkinAwardId('vet-1'), checkinId: 'vet-1', verified: true };
  const first = awardPoints([], event, at(3, 1));
  assert.equal(first.awarded, 200);
  assert.equal(first.records[0].checkinId, 'vet-1');
  assert.equal(awardPoints(first.records, event, at(3, 1)).awarded, 0, 'never twice');
  const council = awardPoints(
    [],
    { type: 'council_registration', id: 'checkin:council-1', checkinId: 'council-1', cycleId: 'MEL-1', verified: true },
    at(3, 1),
  );
  assert.equal(council.awarded, 300);
  assert.equal(council.records[0].cycleId, 'MEL-1');
});

test('status labels', () => {
  assert.equal(checkinStatusLabel('pending'), 'Waiting for review');
  assert.equal(checkinStatusLabel('approved'), 'Approved');
  assert.equal(checkinStatusLabel('rejected'), 'Not approved');
});

test('after a confirmed check-in: when it can be claimed again', () => {
  const day = (m, d, h = 15) => new Date(2026, m, d, h).getTime();
  const award = (type, at, extra = {}) =>
    awardPoints([], { type, id: `checkin:${type}${at}`, verified: true, cycleId: `C${at}`, ...extra }, at).records[0];
  // Vet check approved 22 Oct, 3 pm: 60 days later, from the start of that day.
  const vet = [award('vet_check', day(9, 22))];
  const now = day(9, 22, 16);
  const nextVet = nextCheckinDate('vet_check', [], vet, now);
  assert.ok(nextVet && nextVet.days === 61, JSON.stringify(nextVet));
  assert.equal(new Date(nextVet.at).toDateString(), new Date(2026, 11, 22).toDateString());
  assert.equal(checkinBlockReason('vet_check', [], vet, nextVet.at), null, 'allowed from that day');
  assert.ok(checkinBlockReason('vet_check', [], vet, nextVet.at - 86400000), 'not the day before');
  assert.equal(nextCheckinLabel(nextVet), 'Claim again in 61 days · 22 Dec 2026');
  // Two this year: next year.
  const twice = [award('vet_check', day(0, 10)), award('vet_check', day(5, 1))];
  assert.equal(
    new Date(nextCheckinDate('vet_check', [], twice, day(7, 1)).at).toDateString(),
    new Date(2027, 0, 1).toDateString(),
  );
  // Council: once a year, so 1 Jan.
  const council = [award('council_registration', day(2, 5))];
  assert.equal(
    new Date(nextCheckinDate('council_registration', [], council, day(9, 22)).at).toDateString(),
    new Date(2027, 0, 1).toDateString(),
  );
  // Nothing claimed, or one waiting for review: no date.
  assert.equal(nextCheckinDate('vet_check', [], [], now), null);
  assert.equal(nextCheckinDate('vet_check', [{ type: 'vet_check', status: 'pending' }], vet, now), null);
  assert.equal(nextCheckinLabel({ at: day(9, 23), days: 1 }), 'Claim again tomorrow · 23 Oct 2026');
});
