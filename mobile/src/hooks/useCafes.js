import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';
import { cafesFromMap, normalizeCafe } from '../services/cafes';
import bundled from '../data/cafes.json';

// The partner cafes, from the `cafes` collection in Firestore: the same list for
// every account (and guests), kept up to date while the app is open. The last
// list loaded is saved on the phone for offline use; before anything has loaded
// the bundled list in src/data/cafes.json is shown.
//
// One subscription is shared by every screen that uses this hook.

const CACHE_KEY = 'vitail:cafes:v1';
let state = { cafes: cafesFromMap(bundled.cafes), ready: false, source: 'bundled' };
const listeners = new Set();
let started = false;

function set(next) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener(state));
}

function start() {
  if (started) return;
  started = true;
  AsyncStorage.getItem(CACHE_KEY).then((raw) => {
    if (!raw || state.source === 'cloud') return;
    const cached = cafesFromMap(JSON.parse(raw));
    if (cached.length) set({ cafes: cached, source: 'cache' });
  }).catch(() => {});

  onSnapshot(collection(db, 'cafes'), (snapshot) => {
    const docs = {};
    snapshot.docs.forEach((d) => { docs[d.id] = d.data(); });
    const cafes = Object.entries(docs).map(([id, data]) => normalizeCafe(id, data)).filter((cafe) => cafe?.active);
    // An empty collection (not set up yet) keeps the list already shown.
    if (cafes.length) {
      set({ cafes, ready: true, source: 'cloud' });
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(docs)).catch(() => {});
    } else {
      set({ ready: true });
    }
  }, () => set({ ready: true }));
}

export default function useCafes() {
  const [value, setValue] = useState(state);
  useEffect(() => {
    start();
    listeners.add(setValue);
    setValue(state);
    return () => { listeners.delete(setValue); };
  }, []);
  return value;
}
