import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { hasNotificationPermission, requestNotificationPermission } from '../services/notifications';

const SettingsContext = createContext(undefined);

const PREFS_KEY = 'settings:prefs';
// Both start off: switching notifications on is what triggers the OS permission prompt.
const DEFAULT_PREFS = { notifications: false, walkReminders: false };

// Walk reminders depend on notifications — with notifications off, reminders are off too.
function normalize(prefs) {
  return prefs.notifications ? prefs : { ...prefs, walkReminders: false };
}

export function SettingsProvider({ children }) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);

  function save(next) {
    const normalized = normalize(next);
    setPrefs(normalized);
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(normalized)).catch(() => {});
    return normalized;
  }

  // Load saved prefs, and switch notifications off if the OS permission was
  // revoked (e.g. in the phone's Settings app) so the toggle never lies.
  async function reconcile() {
    let saved = DEFAULT_PREFS;
    try {
      const raw = await AsyncStorage.getItem(PREFS_KEY);
      if (raw) saved = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch (err) {
      // If reading fails, we just keep the defaults.
    }
    const permitted = await hasNotificationPermission().catch(() => false);
    save(permitted ? saved : { ...saved, notifications: false });
  }

  useEffect(() => {
    reconcile();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') reconcile();
    });
    return () => sub.remove();
  }, []);

  // Returns false when notifications couldn't be enabled (permission denied or unsupported).
  async function setNotifications(enabled) {
    if (!enabled) {
      save({ ...prefs, notifications: false });
      return true;
    }
    const granted = await requestNotificationPermission().catch(() => false);
    if (!granted) return false;
    // Turning notifications on also turns walk reminders back on by default.
    save({ ...prefs, notifications: true, walkReminders: true });
    return true;
  }

  function setWalkReminders(enabled) {
    save({ ...prefs, walkReminders: enabled });
  }

  const value = useMemo(
    () => ({ prefs, setNotifications, setWalkReminders }),
    [prefs],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (ctx === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}
