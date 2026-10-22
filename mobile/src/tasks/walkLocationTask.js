import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import { WALK_LOCATION_TASK, receiveBackgroundFixes } from '../services/walkTracker';

// Background walk tracking (development and store builds). Defined at the top
// level and imported from index.js so it's registered when the app starts, even
// if Android starts the app in the background just to deliver locations.
if (Platform.OS !== 'web') {
  try {
    TaskManager.defineTask(WALK_LOCATION_TASK, async ({ data, error }) => {
      if (error || !data?.locations?.length) return;
      await receiveBackgroundFixes(data.locations);
    });
  } catch {
    // Task manager not available (e.g. some Expo Go versions); walks use foreground tracking.
  }
}
