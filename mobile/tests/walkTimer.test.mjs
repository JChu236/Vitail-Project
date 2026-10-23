import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const mathSource = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const mathUrl = 'data:text/javascript;base64,' + Buffer.from(mathSource).toString('base64');
const math = await import(mathUrl);
const rulesSource = (await readFile(new URL('../src/services/pointsRules.js', import.meta.url), 'utf8')).replace(
  "'./walkMath'",
  JSON.stringify(mathUrl),
);
const rulesUrl = 'data:text/javascript;base64,' + Buffer.from(rulesSource).toString('base64');
const rules = await import(rulesUrl);
const codesUrl =
  'data:text/javascript;base64,' +
  Buffer.from(await readFile(new URL('../src/services/referenceCodes.js', import.meta.url), 'utf8')).toString('base64');
const codes = await import(codesUrl);
const checkinsSource = (await readFile(new URL('../src/services/vetCouncilCheckins.js', import.meta.url), 'utf8'))
  .replace("'./pointsRules'", JSON.stringify(rulesUrl))
  .replace("'./walkMath'", JSON.stringify(mathUrl))
  .replace("'./referenceCodes'", JSON.stringify(codesUrl));
const checkins = await import('data:text/javascript;base64,' + Buffer.from(checkinsSource).toString('base64'));
const toUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const distanceUrl = toUrl(
  (await readFile(new URL('../src/services/rewardDistance.js', import.meta.url), 'utf8')).replace(
    "'./walkMath'",
    JSON.stringify(mathUrl),
  ),
);
const cafesUrl = toUrl(
  (await readFile(new URL('../src/services/cafes.js', import.meta.url), 'utf8')).replace(
    "'./rewardDistance'",
    JSON.stringify(distanceUrl),
  ),
);
const places = await import(
  toUrl(
    (await readFile(new URL('../src/services/places.js', import.meta.url), 'utf8'))
      .replace("'./walkMath'", JSON.stringify(mathUrl))
      .replace("'./cafes'", JSON.stringify(cafesUrl)),
  )
);
const require = createRequire(import.meta.url);
const { transformSync } = require('@babel/core');
const source = (await readFile(new URL('../src/context/WalkContext.js', import.meta.url), 'utf8'))
  .replace(/^import\b[\s\S]*?;\r?\n/gm, '')
  .replace(/export function/g, 'function');
const compiled = transformSync(source, {
  configFile: false,
  babelrc: false,
  plugins: [require.resolve('@babel/plugin-transform-react-jsx')],
}).code;

// Drive the actual provider's refs, effects and callbacks with a deterministic
// clock and a location adapter that never returns a fix.
async function setup(meters = 0) {
  const slots = [],
    effectSlots = [];
  let index = 0,
    pendingEffects = [],
    now = new Date(2026, 9, 7, 12).getTime(),
    timer,
    locationError;
  const context = {
    Date: class extends Date {
      static now() {
        return now;
      }
    },
    React: { createElement: (_type, props, child) => ({ ...props, children: child }) },
    createContext: () => ({ Provider: {} }),
    useState(initial) {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = typeof initial === 'function' ? initial() : initial;
      return [
        slots[slot],
        (value) => {
          slots[slot] = typeof value === 'function' ? value(slots[slot]) : value;
        },
      ];
    },
    useRef(initial) {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = { current: initial };
      return slots[slot];
    },
    useEffect(callback, deps) {
      const slot = index++;
      const old = effectSlots[slot];
      if (!old || deps.some((value, i) => !Object.is(value, old.deps[i]))) {
        pendingEffects.push(() => {
          old?.cleanup?.();
          effectSlots[slot] = { deps, cleanup: callback() };
        });
      }
    },
    // Memoising doesn't change what the provider works out, so these just run it.
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useStableValue: (value) => value,
    useStableActions: (actions) => actions,
    AsyncStorage: { getItem: async () => null, setItem: async () => {} },
    ...math,
    ...rules,
    ...checkins,
    ...codes,
    ...places,
    dayKey: () => '2026-10-07',
    awardPoints: (records, event) => rules.awardPoints(records, event, now),
    validFix: () => false,
    measureSegment: () => {
      throw new Error('GPS should not be required for the timer');
    },
    Platform: { OS: 'web' },
    Pedometer: {},
    // Stands in for the walk tracking service (foreground tracking, nothing saved).
    startWalkTracking: async (_onPosition, onError) => {
      locationError = onError;
      return { mode: 'foreground', backgroundDenied: false, remove() {} };
    },
    backgroundUpdatesRunning: async () => false,
    loadActiveWalk: async () => null,
    saveActiveWalk: async () => {},
    clearActiveWalk: async () => {},
    drainQueuedFixes: async () => [],
    locationProblem: async () => null,
    reattachBackgroundTracking: () => ({ remove() {} }),
    isExpoGo: false,
    setInterval(fn) {
      timer = fn;
      return 1;
    },
    clearInterval() {},
  };
  // Stands in for the cloud-synced walk storage hook: today's meters, an editable goal.
  context.useWalkStorage = () => {
    const [goal, setGoal] = context.useState({ km: 4, at: 0 });
    return {
      ready: true,
      error: '',
      syncStatus: 'local',
      syncNow() {},
      recordDistance() {},
      state: { goal, days: meters ? { '2026-10-07': { meters } } : {} },
      setGoal: (km) => setGoal({ km, at: 1 }),
    };
  };
  // Stands in for the synced points ledger: an in-memory list with the same update() contract.
  context.mergeRecords = (a, b) => [...a, ...b];
  context.mergeWalks = (a, b) => [...a, ...b];
  // Signed-in accounts use the Firestore ledger; here it's the same in-memory list.
  context.useCloudLedger = (...args) => context.useSyncedList(...args);
  // Vet/council check-ins have their own hook (and tests); here there are none.
  context.useVetCouncilCheckins = () => ({
    checkins: [],
    checkinsReady: true,
    checkinsError: '',
    submitCheckin: async () => {},
    checkinBlockReason: () => null,
    nextCheckinDate: () => null,
  });
  context.useSyncedList = () => {
    const [, rerender] = context.useState(0);
    const list = context.useRef([]);
    return {
      ready: true,
      items: list.current,
      itemsRef: list,
      error: '',
      syncStatus: 'local',
      syncNow() {},
      update(change) {
        const next = change(list.current);
        if (next !== list.current) {
          list.current = next;
          rerender((n) => n + 1);
        }
        return next;
      },
    };
  };
  vm.createContext(context);
  vm.runInContext(compiled, context);
  function render() {
    index = 0;
    // The walk context, plus the live one inside it (the walk in progress and position).
    const outer = context.WalkProvider({ children: null, storageId: 'test' });
    const value = { ...outer.value, ...outer.children.value };
    const effects = pendingEffects;
    pendingEffects = [];
    effects.forEach((fn) => fn());
    return value;
  }
  render();
  await new Promise((resolve) => setImmediate(resolve));
  let value = render();
  assert.equal(value.ready, true);
  return {
    render,
    advance(ms) {
      now += ms;
      timer();
      return render();
    },
    deny() {
      locationError('Location permission denied');
      return render();
    },
  };
}

test('timer starts without a GPS fix and excludes paused time', async () => {
  const app = await setup();
  app.render().startWalk();
  await Promise.resolve();
  let state = app.advance(3000);
  assert.equal(state.status, 'locating');
  assert.equal(state.session.seconds, 3);
  assert.equal(state.session.meters, 0);
  state.pauseWalk();
  state = app.advance(10000);
  assert.equal(state.isPaused, true);
  assert.equal(state.session.seconds, 3);
  state.resumeWalk();
  await Promise.resolve();
  state = app.advance(2000);
  assert.equal(state.session.seconds, 5);
  state.stopWalk();
  state = app.advance(5000);
  assert.equal(state.session.seconds, 5);
  state.startWalk();
  state = app.advance(1000);
  assert.equal(state.session.seconds, 1);
});

test('permission failure stops the timer and reports the error', async () => {
  const app = await setup();
  app.render().startWalk();
  await Promise.resolve();
  app.advance(2000);
  const denied = app.deny();
  assert.equal(denied.status, 'idle');
  assert.match(denied.error, /permission denied/);
  assert.equal(app.advance(5000).session.seconds, 2);
});

test('provider awards real goal once, includes verification separately and blocks duplicate calls', async () => {
  const app = await setup(5000);
  let state = app.render();
  assert.equal(state.dailyPoints, 40);
  assert.equal(state.dailyGoalPoints, 20);
  assert.equal(state.dailyActivityPoints, 60);
  assert.equal(state.totalPoints, 60);
  state.setDailyGoalKm(1);
  state = app.render();
  state = app.render();
  assert.equal(state.dailyGoalPoints, 20);
  assert.equal(state.pointRecords.length, 1);
  const event = { type: 'vet_check', id: 'verified-vet', verified: true };
  assert.equal(state.claimVerifiedReward(event).awarded, 200);
  assert.equal(state.claimVerifiedReward(event).awarded, 0);
  state = app.render();
  assert.equal(state.dailyActivityPoints, 60);
  assert.equal(state.dailyVerificationPoints, 200);
  assert.equal(state.totalPoints, 260);
  assert.equal(
    state.claimVerifiedReward({ type: 'venue_checkin', id: 'bypass', verified: true, venueId: 'park' }).awarded,
    0,
  );
  assert.equal(state.claimVenueCheckIn({ id: 'park', latitude: 0, longitude: 0, radiusMeters: 50 }, null).awarded, 0);
  // A place check-in needs a fresh reading inside the area after the minimum stay
  // (the provider's clock is 7 Oct 2026, 12:00).
  const T = new Date(2026, 9, 7, 12).getTime();
  const park = { id: 'park', type: 'dog_park', latitude: -37.799, longitude: 144.961, radius: 150 };
  const here = { timestamp: T, coords: { latitude: -37.799, longitude: 144.961, accuracy: 10 } };
  const stayed = (minutes) => ({ arrivedAt: T - minutes * 60000, lastSeen: T });
  assert.equal(state.claimVenueCheckIn(park, here, stayed(1), true).awarded, 0, 'too soon');
  assert.equal(state.claimVenueCheckIn(park, here, null, true).awarded, 0, 'no arrival');
  assert.equal(
    state.claimVenueCheckIn(park, { ...here, timestamp: T - 5 * 60000 }, stayed(10), true).awarded,
    0,
    'old reading',
  );
  assert.equal(state.claimVenueCheckIn(park, here, stayed(6), false).awarded, 0, 'closed');
  assert.equal(state.claimVenueCheckIn(park, here, stayed(6), true).awarded, 12);
  assert.equal(state.claimVenueCheckIn(park, here, stayed(6), true).awarded, 0, 'once a day');
});
