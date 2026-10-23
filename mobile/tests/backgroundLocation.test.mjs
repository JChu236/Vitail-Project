import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Runs src/services/backgroundLocation.js with a stand-in for Android's
// permissions, storage and the explanation pop-up.
const source = (await readFile(new URL('../src/services/backgroundLocation.js', import.meta.url), 'utf8'))
  .replace(/^import\b[\s\S]*?;\r?\n/gm, '')
  .replace(/export (const|async function|function)/g, '$1');

function phone({ granted = false, tapsContinue = true, allowsAllTheTime = true } = {}) {
  const shown = [];
  const asked = [];
  const stored = new Map();
  const context = {
    Alert: {
      alert: (title, message, buttons) => {
        shown.push({ title, message });
        buttons[tapsContinue ? 1 : 0].onPress();
      },
    },
    Location: {
      getBackgroundPermissionsAsync: async () => ({ granted }),
      requestBackgroundPermissionsAsync: async () => {
        asked.push(true);
        granted = allowsAllTheTime;
        return { granted };
      },
    },
    // The phone storage helpers (services/deviceStorage.js).
    readLocal: async (key) => stored.get(key) ?? null,
    saveLocal: async (key, value) => {
      stored.set(key, value);
    },
    removeLocal: async (key) => {
      stored.delete(key);
    },
  };
  vm.createContext(context);
  vm.runInContext(`${source}\nthis.api = { DISCLOSURE, requestBackgroundLocation };`, context);
  return { ...context.api, shown, asked };
}

test('explains first, with the wording Google Play asks for, then asks Android', async () => {
  const p = phone();
  assert.equal(await p.requestBackgroundLocation(), true);
  assert.equal(p.shown.length, 1);
  assert.match(p.shown[0].message, /collects location data/);
  assert.match(p.shown[0].message, /even when the app is closed or not in use/);
  assert.match(p.shown[0].message, /Allow all the time/);
  assert.equal(p.asked.length, 1, 'Android asked only after Continue');
});

test('already allowed: no pop-up and no prompt', async () => {
  const p = phone({ granted: true });
  assert.equal(await p.requestBackgroundLocation(), true);
  assert.equal(p.shown.length, 0);
  assert.equal(p.asked.length, 0);
});

test('"No thanks": Android is not asked, and starting a walk doesn’t ask again', async () => {
  const p = phone({ tapsContinue: false });
  assert.equal(await p.requestBackgroundLocation(), false);
  assert.equal(p.asked.length, 0);
  assert.equal(await p.requestBackgroundLocation(), false);
  assert.equal(p.shown.length, 1, 'not shown again on the next walk');
  // The Check in page's "Turn on" button still asks.
  await p.requestBackgroundLocation({ fromButton: true });
  assert.equal(p.shown.length, 2);
});

test('Continue, then "While using the app" on Android: still off', async () => {
  const p = phone({ allowsAllTheTime: false });
  assert.equal(await p.requestBackgroundLocation(), false);
  assert.equal(p.asked.length, 1);
});
