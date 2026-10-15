import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// Local notifications only — scheduled on the device, no server involved.
// expo-notifications can't schedule on web, so everything here is a no-op there.
export const NOTIFICATIONS_SUPPORTED = Platform.OS !== 'web';

// Default reminder time: after work, before dinner.
export const REMINDER_HOUR = 17;
export const REMINDER_MINUTE = 30;
// Schedule this many days ahead; the window rolls forward whenever the app opens.
const DAYS_AHEAD = 7;
const REMINDER_TYPE = 'walk-reminder';
const CHANNEL_ID = 'walk-reminders';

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

async function cancelWalkReminders() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.content.data?.type === REMINDER_TYPE)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

// Replaces any scheduled walk reminders with one per day for the next week.
// Today's reminder is skipped once a walk has been logged (or its time has passed),
// so nobody gets nagged right after coming home from a walk.
export async function syncWalkReminders({ enabled, walkedToday, dogName }) {
  if (!NOTIFICATIONS_SUPPORTED) return;
  await cancelWalkReminders();
  if (!enabled || !(await hasNotificationPermission())) return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Walk reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const name = dogName || 'your dog';
  const now = new Date();
  for (let i = 0; i < DAYS_AHEAD; i++) {
    if (i === 0 && walkedToday) continue;
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, REMINDER_HOUR, REMINDER_MINUTE);
    if (date <= now) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Time for a walk with ${name}! 🐾`,
        body: 'No walk logged yet today — a quick one keeps your streak going.',
        data: { type: REMINDER_TYPE },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
    });
  }
}
