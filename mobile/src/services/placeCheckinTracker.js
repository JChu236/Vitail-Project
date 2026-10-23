import * as Location from 'expo-location';
import { backgroundSupported, backgroundUpdatesRunning } from './walkTracker';
import { COLORS } from '../theme/colors';
import { requestBackgroundLocation } from './backgroundLocation';

// Keeps the check-in timers going while Vitail is in the background (switched
// away from, not swiped up): a low-power location watch through the task in
// src/tasks/checkinLocationTask.js. It needs location "Allow all the time"; it
// never asks for it by itself (see requestBackgroundCheckins). Android shows a
// "Check-in timer on" notification while it runs. Swiping the app away stops it.

export const CHECKIN_LOCATION_TASK = 'vitail-checkin-location';
// Stop after this long in the background, to save battery.
export const BACKGROUND_LIMIT_MS = 2 * 60 * 60 * 1000;

let listener = null;
let startedAt = null;

// PlaceVisitsContext receives the background readings while the app is running.
export function setCheckinFixListener(fn) {
  listener = fn;
}

// Called by the background task with each batch of readings.
export function receiveCheckinFixes(locations) {
  if (startedAt !== null && Date.now() - startedAt > BACKGROUND_LIMIT_MS) {
    stopBackgroundCheckins();
    return;
  }
  if (listener) (locations || []).forEach((fix) => listener(fix));
}

export async function backgroundCheckinsAllowed() {
  if (!backgroundSupported) return false;
  try {
    return (await Location.getBackgroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

// Asks for "Allow all the time" from the Check in page's "Turn on" button, after
// explaining why (Android asks for it after "While using the app").
export async function requestBackgroundCheckins() {
  if (!backgroundSupported) return false;
  try {
    const foreground = await Location.requestForegroundPermissionsAsync();
    if (!foreground.granted) return false;
    return await requestBackgroundLocation({ fromButton: true });
  } catch {
    return false;
  }
}

// Starts the background watch, if it's allowed and a walk isn't already tracking
// in the background (the walk's readings keep the timers going then).
export async function startBackgroundCheckins() {
  if (!(await backgroundCheckinsAllowed())) return false;
  try {
    if (await backgroundUpdatesRunning()) return false;
    if (await Location.hasStartedLocationUpdatesAsync(CHECKIN_LOCATION_TASK)) return true;
    await Location.startLocationUpdatesAsync(CHECKIN_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 30000,
      distanceInterval: 15,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'Check-in timer on',
        notificationBody: 'Vitail is keeping your check-in timer going in the background.',
        notificationColor: COLORS.primary,
        killServiceOnDestroy: true,
      },
    });
    startedAt = Date.now();
    return true;
  } catch {
    return false;
  }
}

export async function stopBackgroundCheckins() {
  startedAt = null;
  if (!backgroundSupported) return;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(CHECKIN_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(CHECKIN_LOCATION_TASK);
    }
  } catch {
    // Already stopped.
  }
}
