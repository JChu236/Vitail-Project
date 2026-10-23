import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { watchWalkLocation } from './walkLocation';
import { AUTO_END_READINGS, overSpeedCount } from './walkMath';
import { notifyWalkAutoEnded } from './notifications';
import { COLORS } from '../theme/colors';
import { requestBackgroundLocation } from './backgroundLocation';

// One place that decides how a walk is tracked, so the UI doesn't need to know:
//  - 'background': in a development or store build, with "Allow all the time"
//    location, tracking carries on when the phone is locked or the app is in
//    the background (Android shows a "Walk in progress" notification). Fixes go
//    through the task in src/tasks/walkLocationTask.js.
//  - 'foreground': in Expo Go, on the web, or if background location is
//    refused, tracking runs while Vitail is open (the screen is kept awake).

export const WALK_LOCATION_TASK = 'vitail-walk-location';
const ACTIVE_WALK_KEY = 'vitail:activeWalk:v1';
const FIX_QUEUE_KEY = 'vitail:walkFixQueue:v1';

// Expo Go can't run background location on Android, so it always uses 'foreground'.
export const isExpoGo = Constants.executionEnvironment === 'storeClient';
export const backgroundSupported = Platform.OS !== 'web' && !isExpoGo;

// While the app is running, background fixes go straight to the walk; when it
// has been closed, the task queues them for when it reopens.
let liveListener = null;
export function setBackgroundFixListener(listener) {
  liveListener = listener;
}

const slimFix = (fix) => ({
  timestamp: fix.timestamp,
  coords: {
    latitude: fix.coords.latitude,
    longitude: fix.coords.longitude,
    accuracy: fix.coords.accuracy,
    speed: Number.isFinite(fix.coords.speed) ? fix.coords.speed : null,
  },
});

async function readJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// Called by the background task with each batch of fixes.
export async function receiveBackgroundFixes(fixes) {
  const list = (fixes || []).filter((fix) => fix?.coords).map(slimFix);
  if (!list.length) return;
  if (liveListener) {
    liveListener(list);
    return;
  }
  const queue = await readJson(FIX_QUEUE_KEY, []);
  // Even with the app closed, stop tracking once the walk is clearly in a vehicle;
  // the walk is ended (and saved up to that point) when the app next opens.
  let count = 0;
  let previous = queue[queue.length - 1] || null;
  for (const fix of list) {
    count = overSpeedCount(count, previous, fix);
    previous = fix;
  }
  await AsyncStorage.setItem(FIX_QUEUE_KEY, JSON.stringify([...queue, ...list].slice(-5000)));
  if (count >= AUTO_END_READINGS) {
    await stopBackgroundUpdates();
    await notifyWalkAutoEnded();
  }
}

// Fixes saved while the app was closed, oldest first (and clears them).
export async function drainQueuedFixes() {
  const queue = await readJson(FIX_QUEUE_KEY, []);
  await AsyncStorage.removeItem(FIX_QUEUE_KEY).catch(() => {});
  return queue.sort((a, b) => a.timestamp - b.timestamp);
}

// The walk in progress, saved as it goes so it can be restored if the app is
// closed or restarted mid-walk.
export const saveActiveWalk = (walk) => AsyncStorage.setItem(ACTIVE_WALK_KEY, JSON.stringify(walk)).catch(() => {});
export const loadActiveWalk = () => readJson(ACTIVE_WALK_KEY, null);
export async function clearActiveWalk() {
  await AsyncStorage.multiRemove([ACTIVE_WALK_KEY, FIX_QUEUE_KEY]).catch(() => {});
}

export async function backgroundUpdatesRunning() {
  if (!backgroundSupported) return false;
  try {
    return await Location.hasStartedLocationUpdatesAsync(WALK_LOCATION_TASK);
  } catch {
    return false;
  }
}

export async function stopBackgroundUpdates() {
  if (!backgroundSupported) return;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(WALK_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(WALK_LOCATION_TASK);
    }
  } catch {
    // Already stopped.
  }
}

// Starts tracking a walk. Resolves with { mode, backgroundDenied, remove }.
// Rejects with a message to show if location can't be used at all.
export async function startWalkTracking(onFix, onError) {
  if (backgroundSupported) {
    const foreground = await Location.requestForegroundPermissionsAsync();
    if (!foreground.granted) throw new Error('Location permission denied. Enable location access in Settings.');
    if (!(await Location.hasServicesEnabledAsync())) throw new Error('Turn on device location services and try again.');
    // Android only allows asking for background location after foreground, and
    // Vitail explains why first (see backgroundLocation.js).
    const background = { granted: await requestBackgroundLocation() };
    if (background.granted) {
      setBackgroundFixListener((fixes) => fixes.forEach(onFix));
      await Location.startLocationUpdatesAsync(WALK_LOCATION_TASK, {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 5000,
        distanceInterval: 5,
        activityType: Location.ActivityType.Fitness,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'Walk in progress',
          notificationBody: 'Vitail is tracking your walk.',
          notificationColor: COLORS.primary,
          killServiceOnDestroy: false,
        },
      });
      return {
        mode: 'background',
        backgroundDenied: false,
        remove: () => {
          setBackgroundFixListener(null);
          stopBackgroundUpdates();
        },
      };
    }
    const watcher = await watchWalkLocation(onFix, onError);
    return { mode: 'foreground', backgroundDenied: true, remove: () => watcher.remove() };
  }
  const watcher = await watchWalkLocation(onFix, onError);
  return { mode: 'foreground', backgroundDenied: false, remove: () => watcher.remove() };
}

// Re-attaches to background tracking that kept running while the app was closed.
export function reattachBackgroundTracking(onFix) {
  setBackgroundFixListener((fixes) => fixes.forEach(onFix));
  return {
    mode: 'background',
    backgroundDenied: false,
    remove: () => {
      setBackgroundFixListener(null);
      stopBackgroundUpdates();
    },
  };
}

// Why location isn't usable right now, or null: 'denied' or 'off'. Phones only.
export async function locationProblem() {
  if (Platform.OS === 'web') return null;
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return 'denied';
    if (!(await Location.hasServicesEnabledAsync())) return 'off';
  } catch {
    return null;
  }
  return null;
}
