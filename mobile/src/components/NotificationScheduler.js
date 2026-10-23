import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useSettings } from '../context/SettingsContext';
import { useWalk } from '../context/WalkContext';
import { useDogProfile } from '../context/DogProfileContext';
import { syncNotifications } from '../services/notifications';
import { getForecast } from '../services/weather';

// Ignore GPS jitter — a "walk" needs at least this much distance before today's reminder is dropped.
const MIN_WALK_METERS = 100;

// Renders nothing. Reschedules walk reminders, streak alerts and heat warnings
// whenever their inputs change or the app comes back to the foreground (which
// also rolls the 7-day window forward and refreshes the forecast).
export default function NotificationScheduler() {
  const { prefs } = useSettings();
  const { ready, dailyMeters, streak, todayActive, dailyGoalKm } = useWalk();
  const { dog } = useDogProfile();
  const [foregroundCount, setForegroundCount] = useState(0);
  const queue = useRef(Promise.resolve());

  const walkedToday = dailyMeters >= MIN_WALK_METERS;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setForegroundCount((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    // Wait for saved walks to load, or a walk from earlier today would be missed.
    if (!ready) return;
    // Run one sync at a time so overlapping cancels/schedules can't interleave.
    queue.current = queue.current
      .then(async () => {
        const forecast = prefs.notifications && prefs.heatWarnings ? await getForecast() : null;
        await syncNotifications({ prefs, walkedToday, streak, todayActive, dailyGoalKm, dogName: dog.name, forecast });
      })
      // If scheduling fails (e.g. notifications aren't available here), the next change tries again.
      .catch(() => {});
  }, [ready, prefs, walkedToday, streak, todayActive, dailyGoalKm, dog.name, foregroundCount]);

  return null;
}
