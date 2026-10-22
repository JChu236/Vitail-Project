import { Platform } from 'react-native';
import * as Location from 'expo-location';

// One fresh, accurate location reading, e.g. to check the user is at a cafe
// before claiming. Rejects with { code: 'denied' | 'off' | 'unavailable', message }.
export async function getCurrentLocation() {
  const fail = (code, message) => Object.assign(new Error(message), { code });
  if (Platform.OS === 'web') {
    if (!globalThis.isSecureContext || !navigator.geolocation) throw fail('unavailable', 'This browser can’t share your location.');
    return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, (error) => reject(error.code === 1
      ? fail('denied', 'Location permission denied.')
      : fail('unavailable', 'Couldn’t find your location.')), { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }));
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
