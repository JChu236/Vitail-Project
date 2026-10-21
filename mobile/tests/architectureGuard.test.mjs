import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';

const mobileRoot = new URL('../', import.meta.url);

async function source(relativePath) {
  return readFile(new URL(relativePath, mobileRoot), 'utf8');
}

test('generated Expo export directories are not kept in the source tree', async () => {
  const entries = await readdir(mobileRoot, { withFileTypes: true });
  const generated = entries
    .filter((entry) => entry.isDirectory() && /^dist(?:-|$)/.test(entry.name))
    .map((entry) => entry.name);
  assert.deepEqual(generated, [], `remove generated build directories: ${generated.join(', ')}`);
});

test('MapScreen cannot regress to a static image or mock route', { todo: 'planned: MapScreen renders <WalkMap> directly (today it is inside the walk feature components)' }, async () => {
  const mapScreen = await source('src/screens/MapScreen.js');
  assert.match(mapScreen, /<WalkMap/);
  assert.doesNotMatch(mapScreen, /map-placeholder|ImageBackground|mockWalk|mockRoute|Demo Mode/);

  await assert.rejects(
    access(new URL('src/screens/mockWalk.js', mobileRoot)),
    { code: 'ENOENT' },
    'mockWalk.js must not return to production source',
  );
});

test('bottom navigation is Home, Map, History and Settings; dog profile opens from the top-right photo', async () => {
  const navigator = await source('src/navigation/AppNavigator.js');
  const tabs = [...navigator.matchAll(/<Tab\.Screen\s+name=["']([^"']+)["']/g)].map((match) => match[1]);
  assert.deepEqual(tabs, ['Home', 'Map', 'Points History', 'Settings', 'Rewards'], 'tab order changed');
  assert.match(navigator, /name=["']Points History["'][\s\S]*?tabBarLabel:\s*['"]History['"]/);
  assert.match(
    navigator,
    /<Tab\.Screen\s+name=["']Rewards["'][\s\S]*?tabBarButton:\s*\(\)\s*=>\s*null/,
    'Rewards may remain a hidden route, but it must never appear in the bottom bar',
  );

  // Dog Profile is a pop-up screen, not a tab, opened by the photo button on every tab screen.
  assert.match(navigator, /<RootStack\.Screen\s+name=["']DogProfile["']/);
  for (const screen of ['MainScreen', 'MapScreen', 'PointsHistoryScreen', 'SettingsScreen']) {
    assert.match(await source(`src/screens/${screen}.js`), /<DogAvatarButton/, `${screen} is missing the dog profile button`);
  }
});

test('walk UI reads shared state instead of owning another session model', { todo: 'planned: WalkContext driven by walkSessionReducer' }, async () => {
  const mapScreen = await source('src/screens/MapScreen.js');
  const walkContext = await source('src/context/WalkContext.js');
  assert.match(mapScreen, /useWalk\(\)/);
  assert.doesNotMatch(mapScreen, /useState\([^)]*(meters|steps|seconds|path)/);
  assert.match(walkContext, /useReducer\(walkSessionReducer/);
  assert.match(walkContext, /measureSegment\(anchor\.current, fix\)/);
});

test('map protocol and Huawei fallback stay connected to the production flow', { todo: 'planned: WebView location fallback for phones without Google services' }, async () => {
  const nativeMap = await source('src/components/WalkMap.native.js');
  const leafletDocument = await source('src/services/leafletMapDocument.js');
  const walkContext = await source('src/context/WalkContext.js');

  assert.match(nativeMap, /parseMapEvent/);
  assert.match(nativeMap, /MAP_EVENT\.POSITION/);
  assert.match(leafletDocument, /navigator\.geolocation\.watchPosition/);
  assert.match(walkContext, /shouldUseWebLocationFallback/);
  assert.match(walkContext, /acceptWebLocation/);
});
