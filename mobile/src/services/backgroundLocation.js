import { Alert } from 'react-native';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Asking for location "Allow all the time" (background location).
//
// Google Play requires the app to explain this itself, in the app, right before
// Android's permission prompt: what's collected, what it's for, and that it
// happens "even when the app is closed or not in use", with the user choosing
// to go ahead. That's DISCLOSURE below; keep it in line with the Privacy Policy
// (src/data/legal.js) and the Play Console's background location declaration.

export const DISCLOSURE = {
  title: 'Use location in the background?',
  message:
    'Vitail collects location data to track your walks and to keep check-in timers running at dog parks, ' +
    'cafes and restaurants, even when the app is closed or not in use. A notification shows whenever this is ' +
    'happening. Your location is never used for ads.\n\n' +
    'On the next screen, choose "Allow all the time" to turn this on.',
  accept: 'Continue',
  decline: 'No thanks',
};

// Set when the user says "No thanks", so starting a walk doesn't ask every time.
// Buttons that turn it on (e.g. on the Check in page) still ask.
const DECLINED_KEY = 'vitail:backgroundLocationDeclined:v1';

function showDisclosure() {
  return new Promise((resolve) => {
    Alert.alert(
      DISCLOSURE.title,
      DISCLOSURE.message,
      [
        { text: DISCLOSURE.decline, style: 'cancel', onPress: () => resolve(false) },
        { text: DISCLOSURE.accept, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

// Resolves true if background location is (now) allowed. Foreground location
// must already be allowed (Android only asks for background after it).
// `fromButton`: the user tapped something to turn it on, so ask even if they
// said "No thanks" before.
export async function requestBackgroundLocation({ fromButton = false } = {}) {
  try {
    if ((await Location.getBackgroundPermissionsAsync()).granted) return true;
    if (!fromButton && (await AsyncStorage.getItem(DECLINED_KEY).catch(() => null))) return false;
    if (!(await showDisclosure())) {
      await AsyncStorage.setItem(DECLINED_KEY, '1').catch(() => {});
      return false;
    }
    await AsyncStorage.removeItem(DECLINED_KEY).catch(() => {});
    return (await Location.requestBackgroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}
