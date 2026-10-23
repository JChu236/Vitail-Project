import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const { walkingPoints, distanceMeters, dayKey, validFix, measureSegment, walkStreak } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
const fix = (meters, timestamp, accuracy = 3) => ({
  timestamp,
  coords: { latitude: 0, longitude: meters / 111194.92664455874, accuracy },
});

test('daily distance earns floored points at 8 per kilometer, capped at 40', () => {
  for (const [meters, points] of [
    [0, 0],
    [500, 4],
    [999.99, 7],
    [1000, 8],
    [1800, 14],
    [1999, 15],
    [2000, 16],
    [4900, 39],
    [4999, 39],
    [5000, 40],
    [7000, 40],
  ]) {
    assert.equal(walkingPoints(meters), points);
  }
  assert.equal(walkingPoints(600 + 400), 8, 'multiple walks share daily progress');
  assert.equal(walkingPoints(600) + walkingPoints(400), 7, 'separate days do not combine partial kilometers');
});

test('streak counts consecutive days the daily goal was met, staying alive until today ends', () => {
  const goal = () => 2;
  const days = { '2026-02-26': 2500, '2026-02-27': 2000, '2026-02-28': 4000, '2026-03-01': 1999 };
  assert.deepEqual(
    walkStreak(days, goal, '2026-03-01'),
    { streak: 3, todayActive: false },
    'unfinished today keeps the run, across a month boundary',
  );
  assert.deepEqual(walkStreak({ ...days, '2026-03-01': 2000 }, goal, '2026-03-01'), { streak: 4, todayActive: true });
  assert.deepEqual(walkStreak(days, goal, '2026-03-02'), { streak: 0, todayActive: false }, 'a missed day breaks it');
  assert.deepEqual(walkStreak({}, goal, '2026-03-01'), { streak: 0, todayActive: false });
  const history = { '2026-02-26': 2.5, '2026-02-27': 3 };
  assert.deepEqual(
    walkStreak(days, (date) => history[date] ?? 2, '2026-03-01'),
    { streak: 1, todayActive: false },
    'each day is judged against its own goal: 2 km walked fell short of a 3 km goal on the 27th',
  );
});

test('distance is measured in meters and stationary GPS jitter earns nothing', () => {
  const t = new Date(2026, 8, 16, 12).getTime();
  assert.ok(Math.abs(distanceMeters(fix(0, t).coords, fix(1000, t).coords) - 1000) < 0.01);
  let anchor = fix(0, t);
  for (let i = 1; i <= 20; i++) {
    const segment = measureSegment(anchor, fix(i % 2, t + i * 1000));
    assert.equal(segment.meters, 0);
    anchor = segment.anchor;
  }
  assert.ok(measureSegment(fix(0, t), fix(10, t + 10000)).meters > 9.99);
});

test('invalid fixes, jumps, stale samples and midnight gaps are excluded', () => {
  const t = new Date(2026, 8, 16, 12).getTime();
  assert.ok(validFix(fix(0, t), t));
  assert.ok(!validFix(fix(0, t, 100), t));
  assert.ok(!validFix(fix(0, t - 31000), t));
  assert.ok(!validFix({ timestamp: t, coords: { latitude: 100, longitude: 0, accuracy: 1 } }, t));
  assert.equal(measureSegment(fix(0, t), fix(1000, t + 1000)).meters, 0);
  assert.equal(measureSegment(fix(0, t), fix(20, t + 60000)).meters, 0);
  assert.equal(measureSegment(fix(0, t), fix(20, t - 1000)).meters, 0);
  const midnight = new Date(2026, 8, 17).getTime();
  assert.equal(dayKey(midnight), '2026-09-17');
  assert.equal(measureSegment(fix(0, midnight - 5000), fix(10, midnight + 5000)).meters, 0);
});

const locationSource = (await readFile(new URL('../src/services/walkLocation.js', import.meta.url), 'utf8'))
  .replace(/^import\b[\s\S]*?;\r?\n/gm, '')
  .replace('export async function', 'async function');
function browserContext(secure = true) {
  let success, failure, options, removed;
  let tick,
    interval,
    cleared,
    requests = [];
  const sandbox = {
    setInterval(fn, ms) {
      tick = fn;
      interval = ms;
      return 7;
    },
    clearInterval(id) {
      cleared = id;
    },
    Platform: { OS: 'web' },
    isSecureContext: secure,
    navigator: {
      geolocation: {
        watchPosition(ok, fail, opts) {
          success = ok;
          failure = fail;
          options = opts;
          return 0;
        },
        getCurrentPosition(ok, fail, opts) {
          requests.push({ ok, fail, opts });
        },
        clearWatch(id) {
          removed = id;
        },
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(locationSource, sandbox);
  return {
    sandbox,
    requests,
    get tick() {
      return tick;
    },
    get interval() {
      return interval;
    },
    get cleared() {
      return cleared;
    },
    get success() {
      return success;
    },
    get failure() {
      return failure;
    },
    get options() {
      return options;
    },
    get removed() {
      return removed;
    },
  };
}
test('web watch forwards real fixes, reports permission denial and removes watch ID zero', async () => {
  const browser = browserContext();
  let received, error;
  const subscription = await browser.sandbox.watchWalkLocation(
    (p) => {
      received = p;
    },
    (message) => {
      error = message;
    },
  );
  const sample = fix(10, Date.now());
  browser.success(sample);
  assert.equal(received, sample);
  assert.equal(browser.options.enableHighAccuracy, true);
  assert.equal(browser.options.maximumAge, 0);
  browser.failure({ code: 1 });
  assert.match(error, /permission denied/);
  subscription.remove();
  assert.equal(browser.removed, 0);
});
test('web refuses an insecure origin with an actionable message', async () => {
  await assert.rejects(
    browserContext(false).sandbox.watchWalkLocation(
      () => {},
      () => {},
    ),
    /HTTPS or localhost/,
  );
});

test('normal walking updates each second despite a 20 m accuracy radius', () => {
  const t = new Date(2026, 8, 16, 12).getTime();
  let anchor = fix(0, t, 20);
  let total = 0;
  for (let second = 1; second <= 20; second++) {
    const segment = measureSegment(anchor, fix(second * 1.4, t + second * 1000, 20));
    assert.ok(segment.meters > 1.39 && segment.meters < 1.41);
    total += segment.meters;
    anchor = segment.anchor;
  }
  assert.ok(Math.abs(total - 28) < 0.01);
  const stationary = fix(30, t + 21000, 20);
  stationary.coords.speed = 0;
  assert.equal(measureSegment(anchor, stationary).meters, 0);
});

test('one-second requests are bounded, deduplicated, recover from timeout and stop cleanly', async () => {
  const browser = browserContext();
  const received = [];
  const errors = [];
  const watcher = await browser.sandbox.watchWalkLocation(
    (p) => received.push(p),
    (e) => errors.push(e),
  );
  assert.equal(browser.interval, 1000);
  browser.tick();
  browser.tick();
  assert.equal(browser.requests.length, 1);
  browser.requests[0].fail({ code: 3 });
  assert.equal(errors.length, 0);
  browser.tick();
  const sample = fix(10, Date.now());
  browser.success(sample);
  browser.requests[1].ok(sample);
  assert.equal(received.length, 1);
  browser.tick();
  watcher.remove();
  browser.requests[2].ok(fix(20, sample.timestamp + 1000));
  browser.tick();
  assert.equal(received.length, 1);
  assert.equal(browser.requests.length, 3);
  assert.equal(browser.cleared, 7);
});
