import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const babel = require('@babel/core');
const commonjs = require('@babel/plugin-transform-modules-commonjs');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

// Runs the real provider body with deterministic hook, storage and device
// substitutes. This verifies orchestration, not a mounted React UI/device.
function harness({ initial = {}, initialLedger = null, account = 'guest', write, watch, available, read, legacyRewardsRaw = null } = {}) {
  let cursor = 0, clock = new Date(2026, 9, 5, 12).getTime();
  const slots = [], effects = [], watchers = [], steps = [], writes = [];
  const changed = (a, b) => !a || a.length !== b.length || a.some((x, i) => x !== b[i]);
  const stateHook = (initialValue) => {
    const i = cursor++;
    if (!slots[i]) slots[i] = { value: typeof initialValue === 'function' ? initialValue() : initialValue };
    return [slots[i].value, (next) => { slots[i].value = typeof next === 'function' ? next(slots[i].value) : next; }];
  };
  const react = {
    createContext: () => ({}), useContext: () => {}, useState: stateHook,
    useRef: (value) => { const i = cursor++; return slots[i] ||= { current: value }; },
    useReducer: (reducer, arg, init) => {
      const [value, set] = stateHook(() => init(arg));
      return [value, (event) => set((old) => reducer(old, event))];
    },
    useCallback: (fn, deps) => {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps)) slots[i] = { fn, deps };
      return slots[i].fn;
    },
    useEffect: (fn, deps) => {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps)) {
        const old = slots[i]; slots[i] = { deps, cleanup: old?.cleanup };
        effects.push(() => { old?.cleanup?.(); slots[i].cleanup = fn(); });
      }
    },
  };
  const storage = {
    getItem: async (key) => key.includes(':reward-claims:') ? legacyRewardsRaw : read ? read(key) : key.includes(':points:') ? (initialLedger === null ? null : JSON.stringify(initialLedger)) : JSON.stringify(initial),
    setItem: async (key, snapshot) => { writes.push({ key, snapshot }); if (write) return write(key, snapshot); },
  };
  const sensors = { Pedometer: {
    requestPermissionsAsync: async () => ({ granted: true }),
    isAvailableAsync: () => available ? available() : Promise.resolve(true),
    watchStepCount: (callback) => {
      const item = { callback, removed: false, remove() { this.removed = true; } }; steps.push(item); return item;
    },
  } };
  const location = {
    getCurrentWalkLocation: async () => null,
    shouldUseWebLocationFallback: (e) => String(e?.message || e).includes('SERVICE_INVALID'),
    watchWalkLocation: async (callback, onError) => {
      const item = { callback, onError, removed: false, remove() { this.removed = true; } };
      watchers.push(item); return watch ? watch(item) : item;
    },
  };
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [clock])); } static now() { return clock; } }
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    let source = fs.readFileSync(file, 'utf8');
    if (file.endsWith('WalkContext.js')) {
      source = source.replace(/return \(\s*<WalkContext.Provider value=\{\{([\s\S]*?)\}\}>[\s\S]*?<\/WalkContext.Provider>\s*\);/, 'return {$1};');
    }
    const output = babel.transformSync(source, { babelrc: false, configFile: false, plugins: [commonjs] }).code;
    const module = { exports: {} }; cache.set(file, module);
    const localRequire = (name) => {
      if (name === 'react') return react;
      if (name.includes('async-storage')) return storage;
      if (name === 'expo-sensors') return sensors;
      if (name.endsWith('walkLocation')) return location;
      if (name.startsWith('.')) return load(path.resolve(path.dirname(file), `${name}.js`));
      throw new Error(`Unexpected dependency ${name}`);
    };
    vm.runInNewContext(output, { module, exports: module.exports, require: localRequire, Date: Clock,
      setInterval: () => 1, clearInterval: () => {} }, { filename: file });
    return module.exports;
  }
  const { WalkProvider } = load(path.join(root, 'src/context/WalkContext.js'));
  const h = {
    watchers, steps, writes,
    render() { cursor = 0; h.value = WalkProvider({ storageId: account, children: null }); while (effects.length) effects.shift()(); return h.value; },
    async flush() { for (let i = 0; i < 12; i++) await Promise.resolve(); return h.render(); },
    advance(ms) { clock += ms; },
    fix(latitude = 0, longitude = 0) { return { coords: { latitude, longitude, accuracy: 5, speed: 1 }, timestamp: clock }; },
    unmount() { for (const slot of slots) slot?.cleanup?.(); },
  };
  h.render(); return h;
}

test('first pedometer callback and resumed steps are counted without losing a baseline', async () => {
  const h = harness(); await h.flush(); await h.value.startWalk();
  h.steps.at(-1).callback({ steps: 7 }); assert.equal(h.render().session.steps, 7);
  h.value.pauseWalk(); h.render(); await h.value.resumeWalk();
  h.steps.at(-1).callback({ steps: 3 }); assert.equal(h.render().session.steps, 10);
  h.unmount();
});

test('accepted GPS distance immediately before Stop is saved before Summary, only once', async () => {
  const h = harness(); await h.flush(); await h.value.startWalk();
  h.watchers[0].callback(h.fix()); h.advance(2000); h.watchers[0].callback(h.fix(0, 0.00002));
  const stopped = h.value.stopWalk(); h.value.stopWalk();
  assert.equal(h.render().session.phase, 'paused'); assert.equal(h.value.saving, true);
  await stopped; h.render();
  assert.equal(h.value.session.phase, 'summary');
  assert.ok(h.value.session.summary.meters > 2);
  const data = JSON.parse(h.writes.at(-1).snapshot);
  assert.ok(Math.abs(Object.values(data.days)[0] - h.value.session.summary.meters) < 0.0001);
  assert.equal(h.writes.at(-1).key, 'vitail:points:v1:guest');
  assert.equal(data.entries.length, 1);
  assert.ok(h.writes.every((w) => w.key !== 'vitail:walk:v1:guest'), 'never rewrite the legacy key');
  const count = h.watchers.length; await h.value.startWalk(); assert.equal(h.watchers.length, count, 'Summary must reject new start');
  h.unmount();
});

test('failed final save stays paused with intact data, and End retries successfully', async () => {
  let fail = true;
  const h = harness({ write: () => { if (fail) throw new Error('quota'); } });
  await h.flush(); await h.value.startWalk(); h.watchers[0].callback(h.fix());
  h.steps[0].callback({ steps: 5 }); h.advance(65000);
  await h.value.stopWalk(); h.render();
  assert.equal(h.value.session.phase, 'paused'); assert.equal(h.value.saving, false);
  assert.equal(h.value.session.steps, 5); assert.match(h.value.error, /retry End Walk/);
  h.advance(30000); fail = false;
  await h.value.stopWalk(); h.render();
  assert.equal(h.value.session.phase, 'summary'); assert.equal(h.value.session.summary.seconds, 65);
  assert.equal(h.value.session.summary.steps, 5); h.unmount();
});

test('location error on resume preserves route, distance and steps', async () => {
  const h = harness(); await h.flush(); await h.value.startWalk();
  h.watchers[0].callback(h.fix()); h.steps[0].callback({ steps: 8 }); h.value.pauseWalk();
  h.render(); await h.value.resumeWalk(); h.watchers.at(-1).onError('GPS unavailable');
  h.render(); assert.equal(h.value.session.phase, 'paused');
  assert.equal(h.value.session.path.length, 1); assert.equal(h.value.session.steps, 8);
  h.unmount();
});

test('late subscriptions and availability results cannot revive stopped drivers', async () => {
  const lateWatch = deferred(), lateAvailability = deferred();
  const h = harness({ watch: () => lateWatch.promise, available: () => lateAvailability.promise });
  await h.flush(); const starting = h.value.startWalk(); await h.flush();
  await h.value.stopWalk(); h.render();
  lateWatch.resolve(h.watchers[0]); lateAvailability.resolve(false); await starting; h.render();
  assert.equal(h.watchers[0].removed, true); assert.equal(h.value.pedometerStatus, 'idle');
  assert.equal(h.value.session.phase, 'summary'); h.unmount();
});

test('Huawei fallback rejects missing accuracy/timestamp and removes late native watcher', async () => {
  const lateWatch = deferred();
  const h = harness({ watch: () => lateWatch.promise }); await h.flush();
  const starting = h.value.startWalk(); await h.flush();
  h.watchers[0].onError('SERVICE_INVALID'); h.render();
  h.value.acceptWebLocation({ latitude: 0, longitude: 0, accuracy: null });
  assert.equal(h.render().session.phase, 'locating');
  h.value.acceptWebLocation({ latitude: 0, longitude: 0, accuracy: 5, timestamp: h.fix().timestamp });
  assert.equal(h.render().session.phase, 'tracking');
  lateWatch.resolve(h.watchers[0]); await starting;
  assert.equal(h.watchers[0].removed, true); h.unmount();
});

test('cross-midnight Summary includes earned points from both days', async () => {
  const start = new Date(2026, 9, 5, 12).getTime();
  const h = harness(); await h.flush();
  h.advance(new Date(2026, 9, 5, 23, 53, 20).getTime() - start);
  await h.value.startWalk(); let longitude = 0;
  h.watchers[0].callback(h.fix(0, longitude));
  for (let i = 0; i < 800; i++) { h.advance(1000); longitude += 0.000027; h.watchers[0].callback(h.fix(0, longitude)); }
  await h.value.stopWalk(); h.render();
  assert.equal(h.value.session.summary.pointsEarned, 16);
  assert.equal(Object.keys(JSON.parse(h.writes.at(-1).snapshot).days).length, 2);
  h.unmount();
});

test('pending save blocks resume and repeated End; no Summary before storage acknowledges', async () => {
  const pending = deferred(); const h = harness({ write: () => pending.promise });
  await h.flush(); await h.value.startWalk();
  const stopping = h.value.stopWalk(); await h.flush();
  assert.equal(h.value.saving, true); assert.equal(h.value.session.summary, null);
  await h.value.resumeWalk(); await h.value.stopWalk();
  assert.equal(h.watchers.length, 1); assert.equal(h.writes.length, 1);
  pending.resolve(); await stopping; h.render();
  assert.equal(h.value.session.phase, 'summary'); assert.equal(h.value.saving, false);
  h.unmount();
});

test('corrupt or unreadable original data is never replaced with empty defaults', async () => {
  for (const read of [() => '{broken', () => { throw new Error('storage unavailable'); }]) {
    const h = harness({ read }); await h.flush();
    assert.equal(h.value.ready, false); await h.value.startWalk();
    assert.equal(h.watchers.length, 0); assert.equal(h.writes.length, 0);
    h.unmount();
  }
});

test('unmount removes sensors and late native callbacks cannot change the session', async () => {
  const h = harness(); await h.flush(); await h.value.startWalk();
  h.unmount(); h.watchers[0].callback(h.fix()); h.steps[0].callback({ steps: 99 });
  h.render(); assert.equal(h.value.session.steps, 0); assert.equal(h.value.session.path.length, 0);
  assert.equal(h.watchers[0].removed, true); assert.equal(h.steps[0].removed, true);
});

test('Map keeps tested web/native confirmation and exposes saving/error feedback', () => {
  const source = fs.readFileSync(path.join(root, 'src/screens/IntegratedMapScreen.js'), 'utf8');
  assert.match(source, /window\.confirm/);
  assert.match(source, /Alert\.alert/);
  assert.match(source, /if \(saving\) return/);
  assert.equal((source.match(/disabled=\{saving\} onPress=\{requestStop\}/g) || []).length, 2);
  const active = source.slice(source.indexOf('if (isWalking)'), source.indexOf('const progress ='));
  assert.match(active, /\{error \? \(/);
  assert.match(active, /Saving walk/);
});

test('claim, balance and merchant/item survive reload; duplicate claim id is idempotent', async () => {
  const h = harness({ initial: { '2026-10-01': 5000 } }); await h.flush();
  assert.equal(h.value.pointsBalance, 40); assert.equal(h.value.history.length, 0);
  const claim = { id: 'order-1', merchant: 'Test merchant', item: 'Test reward', cost: 16 };
  await h.value.claimReward(claim); h.render();
  await h.value.claimReward(claim); h.render();
  assert.equal(h.value.pointsBalance, 24); assert.equal(h.value.history.length, 1);
  const saved = JSON.parse(h.writes.at(-1).snapshot);
  h.unmount(); const reopened = harness({ initialLedger: saved }); await reopened.flush();
  assert.equal(reopened.value.pointsBalance, 24);
  assert.equal(reopened.value.history[0].merchant, 'Test merchant');
  assert.equal(reopened.value.history[0].item, 'Test reward'); reopened.unmount();
});

test('failed claim never deducts balance, insufficient balance and active walk reject claims', async () => {
  const h = harness({ initial: { '2026-10-01': 5000 }, write: () => { throw new Error('quota'); } });
  await h.flush(); const claim = { id: 'x', merchant: 'Test', item: 'Test', cost: 8 };
  await assert.rejects(h.value.claimReward(claim), /quota/); h.render();
  assert.equal(h.value.pointsBalance, 40); assert.equal(h.value.history.length, 0);
  await assert.rejects(h.value.claimReward({ ...claim, cost: 41 }), /Not enough/);
  await h.value.startWalk();
  await assert.rejects(h.value.claimReward(claim), /Finish your walk/); h.unmount();
});

test('walk save retries create one record with dates, active duration and real first GPS location', async () => {
  let fail = true; const h = harness({ write: () => { if (fail) throw new Error('quota'); } });
  await h.flush(); await h.value.startWalk(); h.advance(1000);
  h.watchers[0].callback(h.fix(-37.8, 144.9)); h.advance(5000);
  await h.value.stopWalk(); h.render(); assert.equal(h.value.history.length, 0);
  fail = false; await h.value.stopWalk(); h.render();
  assert.equal(h.value.history.length, 1); const record = h.value.history[0];
  assert.equal(record.location.latitude, -37.8); assert.equal(record.seconds, 5);
  assert.ok(record.endedAt >= record.startedAt); assert.equal(record.points, 0);
  const saved = JSON.parse(h.writes.at(-1).snapshot); h.unmount();
  const reopened = harness({ initialLedger: saved }); await reopened.flush();
  assert.equal(reopened.value.history[0].id, record.id); reopened.unmount();
});

test('accounts keep separate histories/balances and old keys are never overwritten', async () => {
  const disk = new Map([['vitail:walk:v1:guest', JSON.stringify({ '2026-10-01': 5000 })],
    ['vitail:walk:v1:user-2', JSON.stringify({ '2026-10-01': 1000 })]]);
  const read = (key) => disk.get(key) ?? null;
  const write = (key, value) => disk.set(key, value);
  const h = harness({ read, write }); await h.flush();
  await h.value.claimReward({ id: 'one', merchant: 'Test', item: 'Test', cost: 8 }); h.unmount();
  const other = harness({ read, write, account: 'user-2' }); await other.flush();
  assert.equal(other.value.pointsBalance, 8); assert.equal(other.value.history.length, 0); other.unmount();
  const reopened = harness({ read, write }); await reopened.flush();
  assert.equal(reopened.value.pointsBalance, 32); assert.equal(reopened.value.history.length, 1);
  assert.equal(JSON.parse(disk.get('vitail:walk:v1:guest'))['2026-10-01'], 5000); reopened.unmount();
});

test('corrupt points ledger cannot silently fall back to legacy and lose spending', async () => {
  const h = harness({ read: (key) => key.includes(':points:') ? '{corrupt' : JSON.stringify({ '2026-10-01': 5000 }) });
  await h.flush(); assert.equal(h.value.ready, false); await h.value.startWalk();
  assert.equal(h.watchers.length, 0); assert.equal(h.writes.length, 0); h.unmount();
});

const deletionLedger = () => ({ version: 1, days: { '2026-10-01': 5000 }, entries: [
  { id: 'walk-delete', type: 'walk', atMs: 200, startedAt: 100, endedAt: 200, seconds: 10, meters: 1000, points: 8, location: null },
  { id: 'claim-keep', type: 'claim', atMs: 300, merchant: 'Test', item: 'Coffee', cost: 8 },
] });

test('walk deletion persists across reload without changing balance, days or claims', async () => {
  const h = harness({ initialLedger: deletionLedger() }); await h.flush();
  await h.value.deleteWalkRecord('walk-delete'); h.render();
  assert.equal(h.value.pointsBalance, 32);
  assert.equal(h.value.totalPoints, 40);
  assert.equal(h.value.history.length, 2);
  assert.equal(h.value.history[0].detailsDeleted, true);
  assert.equal(h.value.history[0].points, 8);
  assert.equal(h.value.history[0].atMs, 200);
  assert.equal('location' in h.value.history[0], false);
  assert.equal(h.value.history[1].id, 'claim-keep');
  const saved = JSON.parse(h.writes.at(-1).snapshot);
  assert.deepEqual(saved.days, deletionLedger().days);
  assert.equal(h.writes.at(-1).key, 'vitail:points:v1:guest');
  await h.value.deleteWalkRecord('walk-delete');
  assert.equal(h.writes.length, 1);
  await assert.rejects(h.value.deleteWalkRecord('claim-keep'), /cannot be deleted/);
  h.unmount();
  const reopened = harness({ initialLedger: saved }); await reopened.flush();
  assert.equal(reopened.value.history.length, 2);
  assert.equal(reopened.value.history[0].detailsDeleted, true);
  assert.equal('meters' in reopened.value.history[0], false);
  assert.equal(reopened.value.pointsBalance, 32); reopened.unmount();
});

test('failed deletion retains history and allows retry after storage recovers', async () => {
  let fail = true;
  const h = harness({ initialLedger: deletionLedger(), write: () => { if (fail) throw new Error('quota'); } });
  await h.flush(); await assert.rejects(h.value.deleteWalkRecord('walk-delete'), /quota/); h.render();
  assert.equal(h.value.history.length, 2);
  assert.equal(h.value.history[0].detailsDeleted, undefined);
  assert.equal(h.value.pointsBalance, 32); assert.equal(h.value.saving, false);
  fail = false; await h.value.deleteWalkRecord('walk-delete'); h.render();
  assert.equal(h.value.history.length, 2);
  assert.equal(h.value.history[0].detailsDeleted, true); h.unmount();
});

test('pending deletion blocks competing writes and start; active or unloaded walks reject deletion', async () => {
  const pending = deferred(); const h = harness({ initialLedger: deletionLedger(), write: () => pending.promise });
  await assert.rejects(h.value.deleteWalkRecord('walk-delete'), /Finish your walk/);
  await h.flush(); const deleting = h.value.deleteWalkRecord('walk-delete'); await h.flush();
  assert.equal(h.value.saving, true); assert.equal(h.value.history.length, 2);
  assert.equal(h.value.history[0].detailsDeleted, undefined);
  await assert.rejects(h.value.deleteWalkRecord('walk-delete'), /Finish your walk/);
  await assert.rejects(h.value.claimReward({ id: 'new', merchant: 'Test', item: 'Coffee', cost: 8 }), /Finish your walk/);
  await h.value.startWalk(); assert.equal(h.watchers.length, 0);
  pending.resolve(); await deleting; h.render();
  assert.equal(h.value.history.length, 2);
  assert.equal(h.value.history[0].detailsDeleted, true);
  await h.value.startWalk();
  await assert.rejects(h.value.deleteWalkRecord('claim-keep'), /Finish your walk/);
  assert.equal(h.writes.length, 1); h.unmount();
});

const richDays = () => Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`2026-09-0${i + 1}`, 5000]));
const rewardRequest = { claimId: 'VTINTEGRATION', cafeId: 'paws-and-brew', rewardId: 'coffee' };

test('zero-balance account can complete free test redemption and reload with unchanged balance', async () => {
  const h = harness(); await h.flush();
  const claim = await h.value.updateRewardClaim('create', rewardRequest); h.render();
  assert.equal(claim.points, 0); assert.equal(h.value.pointsBalance, 0);
  await h.value.updateRewardClaim('collect', { claimId: claim.claimId }); h.render();
  const saved = JSON.parse(h.writes.at(-1).snapshot); h.unmount();
  const reopened = harness({ initialLedger: saved }); await reopened.flush();
  assert.equal(reopened.value.pointsBalance, 0);
  assert.equal(reopened.value.rewardClaims[0].status, 'collected');
  assert.equal(reopened.value.history[0].testRedemption, true); reopened.unmount();
});

test('integrated claim creation and collection survive reload with zero test charge and same ID', async () => {
  const h = harness({ initial: richDays() }); await h.flush();
  const claim = await h.value.updateRewardClaim('create', rewardRequest); h.render();
  assert.equal(claim.claimId, rewardRequest.claimId); assert.equal(h.value.pointsBalance, 320);
  assert.equal(h.value.rewardClaims.length, 1); assert.equal(h.value.history.length, 1);
  await h.value.updateRewardClaim('create', rewardRequest); h.render(); assert.equal(h.writes.length, 1);
  const collected = await h.value.updateRewardClaim('collect', { claimId: claim.claimId }); h.render();
  assert.equal(collected.status, 'collected'); assert.equal(h.value.pointsBalance, 320);
  await h.value.updateRewardClaim('collect', { claimId: claim.claimId }); assert.equal(h.writes.length, 2);
  const saved = JSON.parse(h.writes.at(-1).snapshot); h.unmount();
  const reopened = harness({ initialLedger: saved }); await reopened.flush();
  assert.equal(reopened.value.rewardClaims[0].claimId, claim.claimId);
  assert.equal(reopened.value.rewardClaims[0].status, 'collected');
  assert.equal(reopened.value.pointsBalance, 320); reopened.unmount();
});

test('failed create/collect do not publish success or lose balance and can retry', async () => {
  let fail = true; const h = harness({ initial: richDays(), write: () => { if (fail) throw new Error('quota'); } });
  await h.flush(); await assert.rejects(h.value.updateRewardClaim('create', rewardRequest), /quota/); h.render();
  assert.equal(h.value.pointsBalance, 320); assert.equal(h.value.rewardClaims.length, 0);
  fail = false; await h.value.updateRewardClaim('create', rewardRequest); h.render();
  fail = true; await assert.rejects(h.value.updateRewardClaim('collect', { claimId: rewardRequest.claimId }), /quota/); h.render();
  assert.equal(h.value.rewardClaims[0].status, 'ready'); assert.equal(h.value.pointsBalance, 320);
  fail = false; await h.value.updateRewardClaim('collect', { claimId: rewardRequest.claimId }); h.render();
  assert.equal(h.value.rewardClaims[0].status, 'collected'); assert.equal(h.value.history.length, 1); h.unmount();
});

test('legacy reward claims migrate read-only and survive subsequent walk/deletion saves', async () => {
  const legacy = { claimId: 'VTLEGACY', cafeId: 'paws-and-brew', cafeName: 'Cafe1', rewardId: 'coffee', rewardName: 'Regular Coffee', points: 300,
    status: 'ready', createdAt: new Date().toISOString(), collectedAt: null };
  const h = harness({ initial: richDays(), legacyRewardsRaw: JSON.stringify([legacy]) }); await h.flush();
  assert.equal(h.value.rewardClaims[0].claimId, 'VTLEGACY'); assert.equal(h.value.pointsBalance, 320);
  await h.value.updateRewardClaim('collect', { claimId: 'VTLEGACY' }); h.render();
  await h.value.startWalk(); h.advance(1000); h.watchers[0].callback(h.fix());
  await h.value.stopWalk(); h.render();
  await h.value.deleteWalkRecord(h.value.history.find((e) => e.type === 'walk').id); h.render();
  const snapshot = JSON.parse(h.writes.at(-1).snapshot);
  assert.equal(snapshot.rewardClaims[0].status, 'collected'); assert.equal(h.value.pointsBalance, 320);
  assert.ok(h.writes.every((w) => w.key === 'vitail:points:v1:guest')); h.unmount();
});

test('busy/active/account boundaries protect rewards and corrupted legacy claims block load', async () => {
  const pending = deferred(); const h = harness({ initial: richDays(), write: () => pending.promise }); await h.flush();
  const creating = h.value.updateRewardClaim('create', rewardRequest); await h.flush();
  await assert.rejects(h.value.updateRewardClaim('create', { ...rewardRequest, claimId: 'other' }), /Finish/);
  await h.value.startWalk(); assert.equal(h.watchers.length, 0);
  pending.resolve(); await creating; h.render(); await h.value.startWalk();
  await assert.rejects(h.value.updateRewardClaim('collect', { claimId: rewardRequest.claimId }), /Finish/); h.unmount();
  const other = harness({ account: 'other-account', initial: richDays() }); await other.flush();
  assert.equal(other.value.rewardClaims.length, 0); assert.equal(other.value.pointsBalance, 320); other.unmount();
  const broken = harness({ initial: richDays(), legacyRewardsRaw: '{broken' }); await broken.flush();
  assert.equal(broken.value.ready, false); assert.equal(broken.writes.length, 0); broken.unmount();
});
