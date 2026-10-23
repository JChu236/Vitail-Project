import { Platform } from 'react-native';
import * as Location from 'expo-location';

// One fresh, accurate location reading, e.g. to check the user is at a cafe
// before claiming. Rejects with { code: 'denied' | 'off' | 'unavailable', message }.
export async function getCurrentLocation() {
  const fail = (code, message) => Object.assign(new Error(message), { code });
  if (Platform.OS === 'web') {
    if (!globalThis.isSecureContext || !navigator.geolocation)
      throw fail('unavailable', 'This browser can’t share your location.');
    const read = (options) =>
      new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));
    try {
      // A reading up to 10 s old is still current.
      return await read({ enableHighAccuracy: true, maximumAge: 10000, timeout: 8000 });
    } catch (error) {
      if (error.code === 1) throw fail('denied', 'Location permission denied.');
      // While another watch is running (the check-in timers), browsers only
      // report a new position when it changes, so a fresh one may never come.
      // Their latest known position is then where the user still is.
      try {
        const latest = await read({ enableHighAccuracy: true, maximumAge: Infinity, timeout: 5000 });
        return { coords: latest.coords, timestamp: Date.now() };
      } catch {
        throw fail('unavailable', 'Couldn’t find your location.');
      }
    }
  }
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw fail('denied', 'Location permission denied.');
  if (!(await Location.hasServicesEnabledAsync())) throw fail('off', 'Location services are off.');
  try {
    return await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  } catch {
    throw fail('unavailable', 'Couldn’t find your location.');
  }
}
