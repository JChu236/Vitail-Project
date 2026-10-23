import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const mathSource = await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8');
const math = await import(`data:text/javascript;base64,${Buffer.from(mathSource).toString('base64')}`);

test('Haversine distance matches one degree at the equator and is symmetric', () => {
  const origin = { latitude: 0, longitude: 0 };
  const east = { latitude: 0, longitude: 1 };
  const expected = 111194.9266;
  assert.ok(Math.abs(math.distanceMeters(origin, east) - expected) < 0.1);
  assert.ok(Math.abs(math.distanceMeters(east, origin) - expected) < 0.1);
  assert.equal(math.distanceMeters(origin, origin), 0);
});

test('Map tab uses the shared walk state, the real map and no demo data', async () => {
  const source = await readFile(new URL('../src/screens/MapScreen.js', import.meta.url), 'utf8');
  assert.match(source, /useWalk\(\)/);
  assert.match(source, /<WalkMap/);
  assert.doesNotMatch(source, /map-placeholder|ImageBackground|mockWalk|mockRoute|Demo Mode/);
});

test('every platform uses MapLibre with the free OpenFreeMap style, a blue dot and the route line', async () => {
  const style = await readFile(new URL('../src/services/mapStyle.js', import.meta.url), 'utf8');
  assert.match(style, /tiles\.openfreemap\.org/);
  const native = await readFile(new URL('../src/components/WalkMap.native.js', import.meta.url), 'utf8');
  assert.match(native, /@maplibre\/maplibre-react-native/);
  assert.match(native, /UserLocation/);
  assert.match(native, /type="line"/);
  assert.match(native, /userInteraction/, 'dragging the map stops following');
  assert.match(native, /storeClient/, 'Expo Go shows a note instead of crashing');
  const web = await readFile(new URL('../src/components/WalkMap.web.js', import.meta.url), 'utf8');
  assert.match(web, /maplibre-gl/);
  assert.match(web, /dragstart/);
  for (const source of [native, web])
    assert.doesNotMatch(source, /react-native-maps|PROVIDER_GOOGLE|googleMaps|leaflet/i);
});
