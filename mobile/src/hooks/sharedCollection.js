import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';

// A list every account reads from one Firestore collection (partner cafes,
// check-in places), kept up to date while the app is open. The last list loaded
// is saved on the phone for offline use; before anything has loaded the bundled
// list is shown. One subscription is shared by every screen that uses the hook.
//
// `normalize(id, data)` turns a document into what the app shows (or null to skip it).
export default function createSharedCollection({ name, cacheKey, normalize, bundled }) {
  const fromMap = (map) =>
    Object.entries(map || {})
      .map(([id, data]) => normalize(id, data))
      .filter((item) => item?.active);
  let state = { items: fromMap(bundled), ready: false, source: 'bundled' };
  const listeners = new Set();
  let started = false;

  function set(next) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener(state));
  }

  function start() {
    if (started) return;
    started = true;
    AsyncStorage.getItem(cacheKey)
      .then((raw) => {
        if (!raw || state.source === 'cloud') return;
        const cached = fromMap(JSON.parse(raw));
        if (cached.length) set({ items: cached, source: 'cache' });
      })
      .catch(() => {});

    onSnapshot(
      collection(db, name),
      (snapshot) => {
        const docs = {};
        snapshot.docs.forEach((d) => {
          docs[d.id] = d.data();
        });
        const items = fromMap(docs);
        // An empty collection (not set up yet) keeps the list already shown.
        if (items.length) {
          set({ items, ready: true, source: 'cloud' });
          AsyncStorage.setItem(cacheKey, JSON.stringify(docs)).catch(() => {});
        } else {
          set({ ready: true });
        }
      },
      () => set({ ready: true }),
    );
  }

  return function useSharedCollection() {
    const [value, setValue] = useState(state);
    useEffect(() => {
      start();
      listeners.add(setValue);
      setValue(state);
      return () => {
        listeners.delete(setValue);
      };
    }, []);
    return value;
  };
}
