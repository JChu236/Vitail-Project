import { Platform } from 'react-native';
import * as Location from 'expo-location';

const WEB_OPTIONS = { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 };

export function shouldUseWebLocationFallback(error) {
  const message = String(error?.message || error || '');
  return /LocationServices\.API is not available|SERVICE_INVALID|statusCode\s*=\s*17/i.test(message);
}

async function ensureNativeLocationAccess() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new Error('Location permission denied. Enable location access in Settings.');
  if (!(await Location.hasServicesEnabledAsync())) throw new Error('Turn on device location services and try again.');
}

export async function getCurrentWalkLocation() {
  if (Platform.OS === 'web') {
    if (!globalThis.isSecureContext || !navigator.geolocation) {
      throw new Error('Location requires HTTPS or localhost and a browser with location support.');
    }
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, (error) => {
        reject(new Error(error.code === 1
          ? 'Location permission denied. Allow location in browser settings.'
          : 'Unable to get your current location.'));
      }, WEB_OPTIONS);
    });
  }
  await ensureNativeLocationAccess();
  return Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
}

export async function watchWalkLocation(onPosition, onError) {
  if (Platform.OS === 'web') {
    if (!globalThis.isSecureContext || !navigator.geolocation) {
      throw new Error('Location requires HTTPS or localhost and a browser with location support.');
    }
    let stopped = false;
    let pending = false;
    let latestTimestamp = -Infinity;
    const options = WEB_OPTIONS;
    const receive = (fix) => {
      if (stopped || fix.timestamp <= latestTimestamp) return;
      latestTimestamp = fix.timestamp;
      onPosition(fix);
    };
    const fail = (error) => {
      if (stopped) return;
      // A transient timeout must not stop an otherwise healthy watch.
      if (error.code === 1) onError('Location permission denied. Allow location in browser settings and start again.');
    };
    const id = navigator.geolocation.watchPosition(receive, fail, options);
    // Browsers offer no watch interval option. Request a fresh fix every second
    // as well, with at most one outstanding request and no double counting.
    const timer = setInterval(() => {
      if (stopped || pending) return;
      pending = true;
      navigator.geolocation.getCurrentPosition((fix) => {
        pending = false;
        receive(fix);
      }, (error) => { pending = false; fail(error); }, options);
    }, 1000);
    return { remove: () => { stopped = true; clearInterval(timer); navigator.geolocation.clearWatch(id); } };
  }
  await ensureNativeLocationAccess();
  return Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 0, timeInterval: 1000 }, onPosition, onError);
}
