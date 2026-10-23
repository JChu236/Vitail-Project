import AsyncStorage from '@react-native-async-storage/async-storage';

// Saving things on the phone that are only a convenience: cached copies of data
// that also lives in Firestore, remembered choices, photos picked from the
// library, the walk in progress. If the phone can't read or save one (storage
// full or broken), the app carries on: caches are rebuilt from Firestore and
// choices fall back to their defaults. So these never throw.
//
// Data that must not be lost (the day's walking, for points) is saved by
// hooks/useWalkStorage.js instead, which tells the user if saving fails.

export async function readLocal(key) {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

// The saved value parsed as JSON, or `fallback` if there's none (or it's unreadable).
export async function readLocalJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveLocal(key, value) {
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    // See the note at the top: nothing here is required.
  }
}

export function saveLocalJson(key, value) {
  return saveLocal(key, JSON.stringify(value));
}

// Removes one key, or a list of keys.
export async function removeLocal(keys) {
  try {
    if (Array.isArray(keys)) await AsyncStorage.multiRemove(keys);
    else await AsyncStorage.removeItem(keys);
  } catch {
    // See the note at the top: nothing here is required.
  }
}

// Every key saved on the phone (empty if they can't be read).
export async function localKeys() {
  try {
    return await AsyncStorage.getAllKeys();
  } catch {
    return [];
  }
}
