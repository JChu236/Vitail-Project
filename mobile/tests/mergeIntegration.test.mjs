import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('merge preserves teammate authentication, dog profile, navigation and app setup byte for byte', async () => {
  const manifest = JSON.parse(await readFile(new URL('./teammateProtectedFiles.json', import.meta.url)));
  for (const [file, expected] of Object.entries(manifest)) {
    const bytes = await readFile(new URL(`../${file}`, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, file);
  }
});

test('Home and active Map continue reading teammate dog profile while opening points history', async () => {
  const home = await readFile(new URL('../src/screens/MainScreen.js', import.meta.url), 'utf8');
  const map = await readFile(new URL('../src/screens/IntegratedMapScreen.js', import.meta.url), 'utf8');
  assert.match(home, /useDogProfile\(\)/);
  assert.match(home, /navigation.navigate\('DogProfile'\)/);
  assert.match(home, /pointsBalance: totalPoints/);
  assert.match(home, /navigation.navigate\('Points History'\)/);
  assert.match(map, /useDogProfile\(\)/);
  assert.match(map, /Walking with \{dog.name\}/);
});
