import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const math = toUrl(await read('../src/services/walkMath.js'));
const rules = toUrl((await read('../src/services/pointsRules.js')).replace("'./walkMath'", JSON.stringify(math)));
const distance = toUrl((await read('../src/services/rewardDistance.js')).replace("'./walkMath'", JSON.stringify(math)));
const cafes = toUrl((await read('../src/services/cafes.js')).replace("'./rewardDistance'", JSON.stringify(distance)));
const places = toUrl(
  (await read('../src/services/places.js'))
    .replace("'./walkMath'", JSON.stringify(math))
    .replace("'./cafes'", JSON.stringify(cafes)),
);
const source = (await read('../src/services/walkthrough.js'))
  .replace("'./pointsRules'", JSON.stringify(rules))
  .replace("'./walkMath'", JSON.stringify(math))
  .replace("'./places'", JSON.stringify(places))
  .replace("'./rewardDistance'", JSON.stringify(distance));
const { walkthroughSlides } = await import(toUrl(source));

const text = (slides) => slides.map((s) => [s.title, s.body, ...s.points.map((p) => p.text)].join(' ')).join(' ');

test('the tour covers walks, goal and streak, check-ins, rewards, History, then location', () => {
  const slides = walkthroughSlides({ dogName: 'Milo' });
  assert.deepEqual(
    slides.map((s) => s.key),
    ['welcome', 'walks', 'goal', 'checkins', 'rewards', 'history', 'ready'],
  );
  assert.ok(slides.every((s) => s.title && s.body && s.icon));
  assert.match(slides[0].body, /Milo/);
});

test('its numbers are the real rules', () => {
  const all = text(walkthroughSlides({ dogName: 'Milo' }));
  for (const fact of [
    '1 pt for every 125 m',
    'Up to 40 pts a day (5 km)',
    'daily goal: +20 pts',
    '7 days in a row: +20 pts',
    '30 days in a row: +100 pts',
    '+12 pts once a day',
    'Dog parks and beaches: 5 min',
    'Cafes: 10 min · Restaurants: 20 min',
    'Vet check-up +200 · Council registration +300',
    'within 150 m',
    'locked until tomorrow',
  ]) {
    assert.ok(all.includes(fact), fact);
  }
});

test('rewards explain the microchip; without a dog name it still reads well', () => {
  assert.match(text(walkthroughSlides({ dogName: 'Milo' })), /Rewards unlock once Milo's microchip ID is confirmed/);
  assert.ok(!/guest|need an account/i.test(text(walkthroughSlides({ dogName: 'Milo' }))));
  assert.match(walkthroughSlides({})[0].body, /with your dog/);
});
