import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';

// Watches where the user is while `enabled` (the Map tab, before a walk), for
// the map and to tell whether GPS is good enough to start a walk.
// status: 'locating' | 'ready' | 'denied' | 'off' | 'unavailable'.
export default function useLiveLocation(enabled) {
  const [state, setState] = useState({ fix: null, status: 'locating' });
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    let subscription = null;
    const update = (fix) => {
      if (!cancelled) setState({ fix, status: 'ready' });
    };
    const fail = (status) => {
      if (!cancelled) setState((previous) => ({ ...previous, status }));
    };

    (async () => {
      try {
        if (Platform.OS === 'web') {
          if (!globalThis.isSecureContext || !navigator.geolocation) {
            fail('unavailable');
            return;
          }
          const id = navigator.geolocation.watchPosition(
            update,
            (error) => {
              if (error.code === 1) fail('denied');
            },
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
          );
          subscription = { remove: () => navigator.geolocation.clearWatch(id) };
          return;
        }
        const permission = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (!permission.granted) {
          fail('denied');
          return;
        }
        if (!(await Location.hasServicesEnabledAsync())) {
          fail('off');
          return;
        }
        const last = await Location.getLastKnownPositionAsync({ maxAge: 60000 }).catch(() => null);
        if (last) update(last);
        const watcher = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 0 },
          update,
        );
        if (cancelled) watcher.remove();
        else subscription = watcher;
      } catch {
        fail('unavailable');
      }
    })();

    // Re-check every few seconds so "fresh enough to start" stays accurate.
    const timer = setInterval(() => setTick((n) => n + 1), 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      subscription?.remove();
    };
  }, [enabled]);

  return state;
}

// A walk can only start once there's a recent, accurate fix (within 30 m), so
// the first part of the walk is tracked properly.
export const START_ACCURACY_M = 30;
export function gpsReadyToStart(fix, now = Date.now()) {
  const c = fix?.coords;
  return (
    !!c &&
    Number.isFinite(c.latitude) &&
    Number.isFinite(c.longitude) &&
    Number.isFinite(c.accuracy) &&
    c.accuracy <= START_ACCURACY_M &&
    Number.isFinite(fix.timestamp) &&
    now - fix.timestamp <= 120000
  );
}
