import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useSettings } from '../context/SettingsContext';
import { useWalk } from '../context/WalkContext';
import { useDogProfile } from '../context/DogProfileContext';
import { syncWalkReminders } from '../services/notifications';

// Ignore GPS jitter — a "walk" needs at least this much distance before today's reminder is dropped.
const MIN_WALK_METERS = 100;

// Renders nothing. Reschedules walk reminders whenever the inputs change or the
// app comes back to the foreground (which also rolls the 7-day window forward).
export default function WalkReminderScheduler() {
  const { prefs } = useSettings();
  const { ready, dailyMeters } = useWalk();
  const { dog } = useDogProfile();
  const [foregroundCount, setForegroundCount] = useState(0);
  const queue = useRef(Promise.resolve());

  const enabled = prefs.notifications && prefs.walkReminders;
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
      .then(() => syncWalkReminders({ enabled, walkedToday, dogName: dog.name }))
      .catch(() => {});
  }, [ready, enabled, walkedToday, dog.name, foregroundCount]);

  return null;
}
