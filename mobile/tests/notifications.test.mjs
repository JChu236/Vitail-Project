import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Runs the real scheduling code in src/services/notifications.js with a stand-in
// for expo-notifications that records what would be scheduled.
const dataUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const walkMath = dataUrl(await readFile(new URL('../src/services/walkMath.js', import.meta.url), 'utf8'));
const source = (await readFile(new URL('../src/services/notifications.js', import.meta.url), 'utf8'))
  .replace("import { Platform } from 'react-native';", 'const Platform = globalThis.__platform;')
  .replace("import Constants from 'expo-constants';", 'const Constants = { executionEnvironment: "standalone" };')
  .replace(
    "import { requireOptionalNativeModule } from 'expo-modules-core';",
    'const requireOptionalNativeModule = () => ({});',
  )
  .replace(
    "const Notifications = Platform.OS === 'web' || inExpoGoAndroid ? null : loadNotifications();",
    'const Notifications = Platform.OS === "web" ? null : globalThis.__notifications;',
  )
  .replace("from './walkMath'", `from '${walkMath}'`);

const scheduled = [];
globalThis.__platform = { OS: 'ios' };
globalThis.__notifications = {
  setNotificationHandler() {},
  getPermissionsAsync: async () => ({ granted: true }),
  getAllScheduledNotificationsAsync: async () => [],
  cancelScheduledNotificationAsync: async () => {},
  SchedulableTriggerInputTypes: { DATE: 'date' },
  scheduleNotificationAsync: async (request) => {
    scheduled.push(request);
  },
};
const { syncNotifications } = await import(dataUrl(source));

const RealDate = Date;
const morning = new RealDate(2026, 0, 10, 9, 0);
const basePrefs = {
  notifications: true,
  walkReminders: true,
  streakAlerts: true,
  heatWarnings: false,
  reminderHour: 17,
  reminderMinute: 30,
  streakHour: 19,
  streakMinute: 30,
};

// What would be scheduled, as "type day hour:minute | title", at a fixed "now".
async function schedule(prefs, options = {}, now = morning) {
  scheduled.length = 0;
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [now]));
    }
    static now() {
      return now.getTime();
    }
  };
  try {
    await syncNotifications({
      prefs: { ...basePrefs, ...prefs },
      walkedToday: false,
      streak: 0,
      todayActive: false,
      dailyGoalKm: 4,
      dogName: 'Biscuit',
      forecast: null,
      ...options,
    });
  } finally {
    globalThis.Date = RealDate;
  }
  const pad = (n) => String(n).padStart(2, '0');
  return scheduled.map(
    ({ content, trigger }) =>
      `${content.data.type} ${trigger.date.getDate()} ${trigger.date.getHours()}:${pad(trigger.date.getMinutes())} | ${content.title}`,
  );
}

test('walk reminders go out daily at the chosen time, skipping today once walked', async () => {
  const all = await schedule({ reminderHour: 8, reminderMinute: 45 }, {}, new RealDate(2026, 0, 10, 6, 0));
  assert.equal(all.filter((l) => l.startsWith('walk-reminder')).length, 7);
  assert.match(all[0], /^walk-reminder 10 8:45/);
  const walked = await schedule({}, { walkedToday: true });
  assert.ok(!walked.some((l) => l.startsWith('walk-reminder 10 ')));
});

test('streak alert uses the time the user picked, only when the streak is at risk', async () => {
  assert.ok(
    (await schedule({ streakHour: 18, streakMinute: 15 }, { streak: 3 })).includes(
      'streak-alert 10 18:15 | 3-day streak at risk',
    ),
  );
  assert.ok(
    (await schedule({}, { streak: 3 })).some((l) => l.startsWith('streak-alert 10 19:30')),
    'defaults to 7:30pm',
  );
  assert.ok(
    !(await schedule({}, { streak: 3, todayActive: true })).some((l) => l.startsWith('streak-alert')),
    'goal already met',
  );
  assert.ok(!(await schedule({}, { streak: 1 })).some((l) => l.startsWith('streak-alert')), 'streak too short');
  assert.ok(
    !(await schedule({ streakHour: 8, streakMinute: 0 }, { streak: 3 })).some((l) => l.startsWith('streak-alert')),
    'time already passed today',
  );
  assert.ok(
    !(await schedule({ streakAlerts: false }, { streak: 3 })).some((l) => l.startsWith('streak-alert')),
    'switched off',
  );
});

test('nothing is scheduled with notifications off, and messages have no emojis', async () => {
  assert.deepEqual(await schedule({ notifications: false }, { streak: 5 }), []);
  const all = await schedule({}, { streak: 5 });
  assert.ok(all.length > 0);
  assert.ok(
    all.every((l) => !/\p{Extended_Pictographic}/u.test(l)),
    all.join('\n'),
  );
});
