import { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  REMINDER_HOUR,
  REMINDER_MINUTE,
  STREAK_ALERT_HOUR,
  STREAK_ALERT_MINUTE,
  hasNotificationPermission,
  requestNotificationPermission,
} from '../services/notifications';
import { hasLocationPermission, requestLocationPermission } from '../services/weather';
import { useStableActions, useStableValue } from './stableValue';

const SettingsContext = createContext(undefined);

const PREFS_KEY = 'settings:prefs';
// All start off: switching notifications on is what triggers the OS permission prompt.
const DEFAULT_PREFS = {
  notifications: false,
  walkReminders: false,
  streakAlerts: false,
  heatWarnings: false,
  reminderHour: REMINDER_HOUR,
  reminderMinute: REMINDER_MINUTE,
  streakHour: STREAK_ALERT_HOUR,
  streakMinute: STREAK_ALERT_MINUTE,
};

// Every notification type depends on notifications — with notifications off, they're all off too.
function normalize(prefs) {
  return prefs.notifications ? prefs : { ...prefs, walkReminders: false, streakAlerts: false, heatWarnings: false };
}

export function SettingsProvider({ children }) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);

  function save(next) {
    const normalized = normalize(next);
    setPrefs(normalized);
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(normalized)).catch(() => {});
    return normalized;
  }

  // Load saved prefs, and switch toggles off if the OS permission behind them was
  // revoked (e.g. in the phone's Settings app) so the toggles never lie.
  async function reconcile() {
    let saved = DEFAULT_PREFS;
    try {
      const raw = await AsyncStorage.getItem(PREFS_KEY);
      if (raw) saved = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      // If reading fails, we just keep the defaults.
    }
    const notificationsAllowed = await hasNotificationPermission().catch(() => false);
    const locationAllowed = await hasLocationPermission().catch(() => false);
    save({
      ...saved,
      notifications: saved.notifications && notificationsAllowed,
      heatWarnings: saved.heatWarnings && locationAllowed,
    });
  }

  // Check once on start, and again whenever the app comes back to the front.
  const { reconcile: reconcileLatest } = useStableActions({ reconcile });
  useEffect(() => {
    reconcileLatest();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') reconcileLatest();
    });
    return () => sub.remove();
  }, [reconcileLatest]);

  // Returns false when notifications couldn't be enabled (permission denied or unsupported).
  async function setNotifications(enabled) {
    if (!enabled) {
      save({ ...prefs, notifications: false });
      return true;
    }
    const granted = await requestNotificationPermission().catch(() => false);
    if (!granted) return false;
    // Turning notifications on also turns reminders and streak alerts on by default.
    // Heat warnings stay opt-in because they need location permission too.
    save({ ...prefs, notifications: true, walkReminders: true, streakAlerts: true });
    return true;
  }

  function setWalkReminders(enabled) {
    save({ ...prefs, walkReminders: enabled });
  }

  function setStreakAlerts(enabled) {
    save({ ...prefs, streakAlerts: enabled });
  }

  // Returns false when location permission (needed for the local forecast) is denied.
  async function setHeatWarnings(enabled) {
    if (enabled && !(await requestLocationPermission().catch(() => false))) return false;
    save({ ...prefs, heatWarnings: enabled });
    return true;
  }

  function setReminderTime(hour, minute) {
    save({ ...prefs, reminderHour: hour, reminderMinute: minute });
  }

  function setStreakTime(hour, minute) {
    save({ ...prefs, streakHour: hour, streakMinute: minute });
  }

  const actions = useStableActions({
    setNotifications,
    setWalkReminders,
    setStreakAlerts,
    setHeatWarnings,
    setReminderTime,
    setStreakTime,
  });
  const value = useStableValue({ ...actions, prefs });

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (ctx === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}
