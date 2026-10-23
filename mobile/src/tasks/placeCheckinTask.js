import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import { CHECKIN_LOCATION_TASK, receiveCheckinFixes } from '../services/placeCheckinTracker';

// Background check-in timers (development and store builds): location readings
// while Vitail is in the background. Defined at the top level and imported from
// index.js so it's registered when the app starts.
if (Platform.OS !== 'web') {
  try {
    TaskManager.defineTask(CHECKIN_LOCATION_TASK, async ({ data, error }) => {
      if (error || !data?.locations?.length) return;
      receiveCheckinFixes(data.locations);
    });
  } catch {
    // Task manager not available (e.g. Expo Go); timers run while the app is open.
  }
}
