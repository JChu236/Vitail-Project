import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { dayKey } from './walkMath';

// Local notifications only — scheduled on the device, no server involved.
// expo-notifications can't schedule on web, and Expo Go on Android no longer
// includes its native module (importing it there crashes the app), so it's
// loaded only where it works and everything here is a no-op elsewhere.
// Development and store builds, and Expo Go on iPhone, get notifications.
const inExpoGoAndroid =
  Platform.OS === 'android' &&
  (Constants.executionEnvironment === 'storeClient' || !requireOptionalNativeModule('ExpoTopicSubscriptionModule'));
function loadNotifications() {
  try {
    return require('expo-notifications');
  } catch {
    return null;
  }
}
const Notifications = Platform.OS === 'web' || inExpoGoAndroid ? null : loadNotifications();
export const NOTIFICATIONS_SUPPORTED = !!Notifications;

// Default reminder time (after work, before dinner); users can change it in Settings.
export const REMINDER_HOUR = 17;
export const REMINDER_MINUTE = 30;
// Default streak alert time (users can change it in Settings): late enough to be a
// last call, early enough to still fit a walk in.
export const STREAK_ALERT_HOUR = 19;
export const STREAK_ALERT_MINUTE = 30;
// Hot-day heads-up goes out early so there's still time for a cool morning walk.
export const HEAT_ALERT_HOUR = 7;
// Days forecast to reach this get a morning heat warning.
export const HOT_DAY_MAX_C = 30;
// A walk reminder whose hour is at least this hot gets a heat-safety message instead.
const HOT_WALK_C = 28;
// Streak alerts only once there's a streak worth protecting.
const MIN_STREAK_TO_ALERT = 2;
// Schedule this many days ahead; the window rolls forward whenever the app opens.
const DAYS_AHEAD = 7;

const TYPES = {
  walk: { type: 'walk-reminder', channel: 'walk-reminders', name: 'Walk reminders' },
  streak: { type: 'streak-alert', channel: 'streak-alerts', name: 'Streak alerts' },
  heat: { type: 'heat-warning', channel: 'heat-warnings', name: 'Heat warnings' },
};
const OUR_TYPES = new Set(Object.values(TYPES).map((t) => t.type));

if (NOTIFICATIONS_SUPPORTED) {
  // Show reminders as a banner even if the app happens to be open.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function hasNotificationPermission() {
  if (!NOTIFICATIONS_SUPPORTED) return false;
  const { granted } = await Notifications.getPermissionsAsync();
  return granted;
}

// Asks the OS for permission if it hasn't been decided yet. Returns true when granted.
export async function requestNotificationPermission() {
  if (!NOTIFICATIONS_SUPPORTED) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

async function cancelOurNotifications() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => OUR_TYPES.has(n.content.data?.type))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

function schedule(kind, date, title, body) {
  return Notifications.scheduleNotificationAsync({
    content: { title, body, data: { type: kind.type } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: kind.channel },
  });
}

// Sent straight away when a walk ends automatically (vehicle speed) while Vitail
// is in the background or closed. The full summary shows when the app reopens.
const WALK_ENDED = { type: 'walk-ended', channel: 'walk-updates', name: 'Walk updates' };
export async function notifyWalkAutoEnded() {
  if (!NOTIFICATIONS_SUPPORTED) return;
  try {
    if (!(await hasNotificationPermission())) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(WALK_ENDED.channel, {
        name: WALK_ENDED.name,
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Walk terminated',
        body: 'Moving too fast to be walking. Your walk so far is saved.',
        data: { type: WALK_ENDED.type },
      },
      trigger: Platform.OS === 'android' ? { channelId: WALK_ENDED.channel } : null,
    });
  } catch {
    // Not being able to notify shouldn't affect the walk itself.
  }
}

function hourKey(date) {
  return `${dayKey(date.getTime())}T${String(date.getHours()).padStart(2, '0')}:00`;
}

// Replaces everything Vitail has scheduled with a fresh set built from the
// current settings, today's walking and (for heat warnings) the forecast.
export async function syncNotifications({ prefs, walkedToday, streak, todayActive, dailyGoalKm, dogName, forecast }) {
  if (!NOTIFICATIONS_SUPPORTED) return;
  await cancelOurNotifications();
  if (!prefs.notifications || !(await hasNotificationPermission())) return;

  if (Platform.OS === 'android') {
    for (const kind of Object.values(TYPES)) {
      await Notifications.setNotificationChannelAsync(kind.channel, {
        name: kind.name,
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
  }

  const name = dogName || 'your dog';
  const now = new Date();
  const at = (dayOffset, hour, minute = 0) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, minute);
  const heat = prefs.heatWarnings && forecast;

  for (let i = 0; i < DAYS_AHEAD; i++) {
    // Walk reminder: skipped today once a walk has been logged, so nobody gets
    // nagged right after coming home.
    const walkAt = at(i, prefs.reminderHour, prefs.reminderMinute);
    if (prefs.walkReminders && walkAt > now && !(i === 0 && walkedToday)) {
      const temp = heat ? forecast.hourly[hourKey(walkAt)] : undefined;
      if (temp >= HOT_WALK_C) {
        await schedule(
          TYPES.walk,
          walkAt,
          `It's ${Math.round(temp)}° — careful walking ${name}`,
          'Hot pavement can burn paws. Check it with the back of your hand, or wait until it cools down.',
        );
      } else {
        await schedule(
          TYPES.walk,
          walkAt,
          `Time for a walk with ${name}!`,
          `No walk logged yet today — your ${dailyGoalKm} km goal is waiting.`,
        );
      }
    }

    // Heat warning: morning heads-up on days forecast to be hot.
    const heatAt = at(i, HEAT_ALERT_HOUR);
    const max = heat ? forecast.dailyMax[dayKey(heatAt.getTime())] : undefined;
    if (max >= HOT_DAY_MAX_C && heatAt > now) {
      await schedule(
        TYPES.heat,
        heatAt,
        `Hot day ahead — ${Math.round(max)}°`,
        `Walk ${name} early or after sunset, bring water, and keep off hot pavement.`,
      );
    }
  }

  // Streak alert: today only. Whether tomorrow's streak is at risk depends on
  // whether they walk today, so it gets scheduled on the next app open instead.
  const streakAt = at(0, prefs.streakHour ?? STREAK_ALERT_HOUR, prefs.streakMinute ?? STREAK_ALERT_MINUTE);
  if (prefs.streakAlerts && !todayActive && streak >= MIN_STREAK_TO_ALERT && streakAt > now) {
    await schedule(
      TYPES.streak,
      streakAt,
      `${streak}-day streak at risk`,
      `Hit today's ${dailyGoalKm} km goal before midnight.`,
    );
  }
}
