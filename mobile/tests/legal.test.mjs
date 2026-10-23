import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const client = toUrl(await read('../src/config/client.js'));
const { LEGAL_DOCS, LEGAL_VERSION } = await import(
  toUrl((await read('../src/data/legal.js')).replace("'../config/client'", JSON.stringify(client)))
);

const math = toUrl(await read('../src/services/walkMath.js'));
const rules = toUrl((await read('../src/services/pointsRules.js')).replace("'./walkMath'", JSON.stringify(math)));
const distance = toUrl((await read('../src/services/rewardDistance.js')).replace("'./walkMath'", JSON.stringify(math)));
const cafes = toUrl((await read('../src/services/cafes.js')).replace("'./rewardDistance'", JSON.stringify(distance)));
const places = toUrl(
  (await read('../src/services/places.js'))
    .replace("'./walkMath'", JSON.stringify(math))
    .replace("'./cafes'", JSON.stringify(cafes)),
);
const codes = toUrl(await read('../src/services/referenceCodes.js'));
const checkins = toUrl(
  (await read('../src/services/vetCouncilCheckins.js'))
    .replace("'./pointsRules'", JSON.stringify(rules))
    .replace("'./walkMath'", JSON.stringify(math))
    .replace("'./referenceCodes'", JSON.stringify(codes)),
);
const helpSource = (await read('../src/data/help.js'))
  .replace("'../services/pointsRules'", JSON.stringify(rules))
  .replace("'../services/walkMath'", JSON.stringify(math))
  .replace("'../services/places'", JSON.stringify(places))
  .replace("'../services/rewardDistance'", JSON.stringify(distance))
  .replace("'../services/vetCouncilCheckins'", JSON.stringify(checkins))
  .replace("'../config/client'", JSON.stringify(client));
const { helpTopics } = await import(toUrl(helpSource));

const docText = (doc) =>
  [
    doc.title,
    doc.intro,
    ...doc.sections.flatMap((s) => [
      s.heading,
      ...(s.paragraphs || []),
      ...(s.bullets || []),
      ...(s.paragraphs2 || []),
    ]),
  ].join(' ');

test('privacy policy covers what the app actually does with data', () => {
  const text = docText(LEGAL_DOCS.privacy);
  for (const must of [
    'Privacy Act 1988',
    'Australian Privacy Principles',
    'Google Firebase',
    'outside Australia',
    'microchip',
    '"All the time"',
    'background',
    'route of your walks',
    'Delete account',
    'OpenFreeMap',
    'Open-Meteo',
    'do not sell',
    'oaic.gov.au',
    '30 days',
    'under 16',
  ]) {
    assert.ok(text.includes(must), must);
  }
});

test('terms cover points, rewards, fair use, safety and Victorian law', () => {
  const text = docText(LEGAL_DOCS.terms);
  for (const must of [
    '16 or older',
    'no cash value',
    'on hold',
    'Australian Consumer Law',
    'location-spoofing',
    'leash',
    'Victoria, Australia',
    'delete your account',
  ]) {
    assert.ok(text.includes(must), must);
  }
  assert.ok(!/guest/i.test(docText(LEGAL_DOCS.terms) + docText(LEGAL_DOCS.privacy)), 'no guest mode any more');
  assert.equal(LEGAL_VERSION, 1);
});

test('the website copies in docs/legal match the app', async () => {
  const before = [await read('../../docs/legal/TERMS.md'), await read('../../docs/legal/PRIVACY_POLICY.md')];
  execFileSync('node', [fileURLToPath(new URL('../scripts/export-legal.mjs', import.meta.url))]);
  const after = [await read('../../docs/legal/TERMS.md'), await read('../../docs/legal/PRIVACY_POLICY.md')];
  assert.deepEqual(after, before, 'run node scripts/export-legal.mjs and commit the result');
});

test('Help & FAQ: every topic answered, with the real numbers', () => {
  const topics = helpTopics();
  assert.deepEqual(
    topics.map((t) => t.title),
    ['Getting started', 'Walks and points', 'Daily goal and streak', 'Check-ins', 'Rewards', 'Account and privacy'],
  );
  assert.ok(topics.every((t) => t.questions.length >= 2 && t.questions.every(({ q, a }) => q && a.length > 20)));
  const all = topics.flatMap((t) => t.questions.map(({ q, a }) => `${q} ${a}`)).join(' ');
  for (const fact of [
    '1 point for every 125 m',
    'up to 40 points a day (5 km)',
    'faster than 25 km/h',
    '+20 pts once a day',
    'Reaching 7 days earns a +20 pts bonus',
    '30 days earns +100 pts',
    'Stay 5 min at a dog park',
    '10 min at a cafe',
    '20 min at a restaurant',
    '+12 pts',
    'Within 80 m',
    '+200 pts for a vet check-up (up to twice a year, at least 60 days apart)',
    '+300 pts for council registration (once a year)',
    'within 150 m',
    'Cancel claim',
    'Delete account',
  ]) {
    assert.ok(all.includes(fact), fact);
  }
  assert.ok(!/guest/i.test(all), 'no guest mode any more');
});
