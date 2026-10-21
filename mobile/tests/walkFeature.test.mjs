import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

function dataUrl(source) {
  return `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
}

const mathSource = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const mathUrl = dataUrl(mathSource);
const math = await import(mathUrl);

const sessionSource = (await readFile(new URL('../src/services/walkSession.js', import.meta.url), 'utf8'))
  .replace("from './walkMath'", `from '${mathUrl}'`);
const session = await import(dataUrl(sessionSource));

const protocolSource = (await readFile(new URL('../src/services/mapProtocol.js', import.meta.url), 'utf8'))
  .replace("from './walkMath'", `from '${mathUrl}'`);
const protocol = await import(dataUrl(protocolSource));

test('elapsed time formatting supports minutes, hours and invalid input', () => {
  assert.equal(math.formatElapsedTime(0), '00:00');
  assert.equal(math.formatElapsedTime(65.9), '01:05');
  assert.equal(math.formatElapsedTime(3661), '01:01:01');
  assert.equal(math.formatElapsedTime(-9), '00:00');
  assert.equal(math.formatElapsedTime(Number.NaN), '00:00');
});

test('Haversine distance matches one degree at the equator and is symmetric', () => {
  const origin = { latitude: 0, longitude: 0 };
  const east = { latitude: 0, longitude: 1 };
  const expected = 111194.9266;
  assert.ok(Math.abs(math.distanceMeters(origin, east) - expected) < 0.1);
  assert.ok(Math.abs(math.distanceMeters(east, origin) - expected) < 0.1);
  assert.equal(math.distanceMeters(origin, origin), 0);
});

test('walk state transitions preserve pause time and produce a real summary', () => {
  const t = 1_800_000_000_000;
  let state = session.createWalkSession();
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.START_REQUESTED });
  assert.equal(state.phase, session.WALK_PHASE.LOCATING);

  state = session.walkSessionReducer(state, {
    type: session.WALK_EVENT.LOCATION_ACCEPTED,
    point: { latitude: -37.8, longitude: 144.9 },
    meters: 800,
    atMs: t,
  });
  assert.equal(state.phase, session.WALK_PHASE.TRACKING);
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.STEPS_UPDATED, steps: 1200 });
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.TICK, atMs: t + 65_000 });
  assert.equal(state.seconds, 65);

  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.PAUSE_REQUESTED, atMs: t + 65_000 });
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.TICK, atMs: t + 125_000 });
  assert.equal(state.seconds, 65, 'paused time must not be counted');

  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.RESUME_REQUESTED, atMs: t + 125_000 });
  state = session.walkSessionReducer(state, {
    type: session.WALK_EVENT.LOCATION_ACCEPTED,
    point: { latitude: -37.81, longitude: 144.91 },
    meters: 1300,
    atMs: t + 126_000,
  });
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.STOP_REQUESTED, atMs: t + 135_000, pointsEarned: 8 });

  assert.equal(state.phase, session.WALK_PHASE.SUMMARY);
  assert.equal(state.summary.seconds, 75);
  assert.equal(state.summary.formattedTime, '01:15');
  assert.equal(state.summary.meters, 2100);
  assert.equal(state.summary.steps, 1200);
  assert.equal(state.summary.pointsEarned, 8);
  assert.equal(state.summary.completedTasks, 2);

  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.SUMMARY_DISMISSED });
  assert.deepEqual(state, session.createWalkSession());
});

test('invalid state transitions do not mutate the session', () => {
  const idle = session.createWalkSession();
  assert.equal(session.walkSessionReducer(idle, { type: session.WALK_EVENT.PAUSE_REQUESTED, atMs: 1 }), idle);
  assert.equal(session.walkSessionReducer(idle, { type: session.WALK_EVENT.STOP_REQUESTED, atMs: 1 }), idle);
});

test('pausing before the first GPS fix does not create negative or delayed time', () => {
  const t = 1_800_000_000_000;
  let state = session.createWalkSession();
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.START_REQUESTED });
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.PAUSE_REQUESTED, atMs: t });
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.RESUME_REQUESTED, atMs: t + 60_000 });
  state = session.walkSessionReducer(state, {
    type: session.WALK_EVENT.LOCATION_ACCEPTED,
    point: { latitude: -37.8, longitude: 144.9 },
    meters: 0,
    atMs: t + 61_000,
  });
  state = session.walkSessionReducer(state, { type: session.WALK_EVENT.TICK, atMs: t + 66_000 });
  assert.equal(state.seconds, 5);
});

test('map protocol validates commands, events and coordinates', () => {
  const command = protocol.createMapCommand(
    protocol.MAP_COMMAND.SET_POSITION,
    { point: { latitude: -37.8, longitude: 144.9 } },
    'map-1',
  );
  assert.equal(command.version, protocol.MAP_PROTOCOL_VERSION);
  assert.throws(() => protocol.createMapCommand('UNKNOWN', {}, 'map-2'), /Unknown map command/);
  assert.throws(() => protocol.createMapCommand(protocol.MAP_COMMAND.SET_PATH, {}, ''), /requestId/);

  const parsed = protocol.parseMapEvent(JSON.stringify({
    version: 1,
    direction: 'map-to-native',
    type: protocol.MAP_EVENT.ACK,
    requestId: 'map-1',
    payload: { commandType: protocol.MAP_COMMAND.SET_POSITION },
  }));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.message.requestId, 'map-1');
  const positionEvent = protocol.parseMapEvent(JSON.stringify({
    version: 1,
    direction: 'map-to-native',
    type: protocol.MAP_EVENT.POSITION,
    payload: { point: { latitude: -37.8, longitude: 144.9, accuracy: 5 } },
  }));
  assert.equal(positionEvent.ok, true);
  assert.equal(positionEvent.message.payload.point.accuracy, 5);
  assert.deepEqual(protocol.parseMapEvent('{broken'), { ok: false, reason: 'invalid-json' });
  assert.equal(protocol.parseMapEvent({ version: 99, direction: 'map-to-native', type: 'ACK' }).reason, 'unsupported-version');

  assert.deepEqual(protocol.sanitizeMapPath([
    { latitude: 0, longitude: 0, accuracy: 3 },
    { latitude: 200, longitude: 0 },
    null,
  ]), [{ latitude: 0, longitude: 0 }]);
  assert.match(protocol.commandInjectionScript({ value: '<script>' }), /\\u003cscript>/);
});

test('MapScreen uses the shared WalkContext and contains no demo session data', { todo: 'planned: Walk Tasks section and acceptWebLocation fallback in MapScreen' }, async () => {
  const source = await readFile(new URL('../src/screens/MapScreen.js', import.meta.url), 'utf8');
  assert.match(source, /useWalk\(\)/);
  assert.doesNotMatch(source, /useWalkSession|Demo Mode|INITIAL_TODAY_STATS|distanceKm:\s*3\.2/);
  assert.match(source, /pauseWalk/);
  assert.match(source, /Walk Tasks/);
  assert.match(source, /acceptWebLocation/);
});

test('Leaflet document provides real WebView geolocation without simulated points', async () => {
  const source = await readFile(new URL('../src/services/leafletMapDocument.js', import.meta.url), 'utf8');
  assert.match(source, /navigator\.geolocation\.watchPosition/);
  assert.match(source, /post\('POSITION'/);
  assert.match(source, /SET_GEOLOCATION/);
  assert.doesNotMatch(source, /DEMO_ORIGIN|demoSteps|mockRoute/);
});
