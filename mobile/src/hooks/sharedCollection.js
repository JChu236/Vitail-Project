import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase';
import { readLocalJson, saveLocalJson } from '../services/deviceStorage';

// A list every account reads from one Firestore collection (partner cafes,
// check-in places), kept up to date while the app is open. The last list loaded
// is saved on the phone for offline use; before anything has loaded the bundled
// list is shown. One subscription is shared by every screen that uses the hook.
//
// `normalize(id, data)` turns a document into what the app shows (or null to skip it).
//
// This isn't a hook itself: it makes one (see useCafes.js and usePlaces.js).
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
    readLocalJson(cacheKey, null).then((saved) => {
      if (!saved || state.source === 'cloud') return;
      const cached = fromMap(saved);
      if (cached.length) set({ items: cached, source: 'cache' });
    });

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
          saveLocalJson(cacheKey, docs);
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
