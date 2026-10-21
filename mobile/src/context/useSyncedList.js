import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';
import { listKey } from '../services/pointsCloudState';

const SYNC_INTERVAL_MS = 5000;

// A list saved on the phone first, then merged into users/{uid}/walkState/{docId}
// for signed-in accounts. `merge(a, b)` must be a union that's safe to repeat and
// returns a normalised (sorted, validated) list — see pointsCloudState.js.
// Lists are compared with listKey, which ignores the field order Firestore returns.
// syncStatus: 'local' (guest, phone only) | 'pending' | 'syncing' | 'synced' | 'error'.
// `cloud: false` keeps the list on this phone only (guests, or data that has moved
// to its own Firestore records — see useCloudLedger).
export default function useSyncedList({ storageId, localKey, docId, merge, cloud = true }) {
  const isGuest = storageId === 'guest' || !cloud;
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [syncStatus, setSyncStatus] = useState(isGuest ? 'local' : 'pending');
  const itemsRef = useRef([]);   // always the latest list, for synchronous checks
  const uploaded = useRef(null); // JSON of the list the cloud last confirmed
  const writes = useRef(Promise.resolve());
  const flushRef = useRef(() => {});
  const mergeRef = useRef(merge);
  mergeRef.current = merge;

  function apply(next) {
    itemsRef.current = next;
    setItems(next);
    const value = JSON.stringify(next);
    writes.current = writes.current.catch(() => {}).then(() => AsyncStorage.setItem(localKey, value))
      .catch(() => setError('Could not save on this device. Keep the app open and check storage.'));
  }

  const statusFor = () => (listKey(itemsRef.current) === uploaded.current ? 'synced' : 'pending');

  useEffect(() => {
    let disposed = false;
    AsyncStorage.getItem(localKey).then((raw) => {
      const saved = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(saved)) throw new Error('Invalid saved list');
      if (disposed) return;
      const loaded = mergeRef.current([], saved);
      itemsRef.current = loaded;
      setItems(loaded);
      setReady(true);
    }).catch(() => { if (!disposed) setError('Could not load saved data. Reload the app before continuing.'); });
    return () => { disposed = true; };
  }, [localKey]);

  useEffect(() => {
    if (isGuest || !ready) return undefined;
    let disposed = false;
    let busy = false;
    const ref = doc(db, 'users', storageId, 'walkState', docId);

    // Bring in anything other phones have added.
    const unsubscribe = onSnapshot(ref, (snapshot) => {
      if (disposed || snapshot.metadata.hasPendingWrites) return;
      const remote = mergeRef.current([], snapshot.exists() ? snapshot.data().items : []);
      const next = mergeRef.current(itemsRef.current, remote);
      if (listKey(next) !== listKey(itemsRef.current)) apply(next);
      uploaded.current = listKey(remote);
      setSyncStatus(statusFor());
    }, () => { if (!disposed) setSyncStatus('error'); });

    async function flush() {
      if (busy || disposed) return;
      busy = true;
      try {
        const local = itemsRef.current;
        if (listKey(local) === uploaded.current) { setSyncStatus('synced'); return; }
        setSyncStatus((s) => (s === 'error' ? s : 'syncing'));
        const merged = await runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(ref);
          const next = mergeRef.current(snapshot.exists() ? snapshot.data().items : [], local);
          transaction.set(ref, { items: next, updatedAt: serverTimestamp() });
          return next;
        });
        if (disposed) return;
        uploaded.current = listKey(merged);
        const next = mergeRef.current(itemsRef.current, merged);
        if (listKey(next) !== listKey(itemsRef.current)) apply(next);
        setSyncStatus(statusFor());
      } catch {
        if (!disposed) setSyncStatus('error');
      } finally {
        busy = false;
      }
    }

    flushRef.current = flush;
    const timer = setInterval(flush, SYNC_INTERVAL_MS);
    const appState = AppState.addEventListener('change', flush);
    flush();
    return () => {
      disposed = true;
      clearInterval(timer);
      appState.remove();
      unsubscribe();
      flushRef.current = () => {};
    };
  }, [isGuest, ready, storageId, docId]);

  // Applies a change straight away on the phone, then uploads it.
  // `change` gets the latest list and returns the new one (or the same list for no change).
  function update(change) {
    const next = change(itemsRef.current);
    if (next === itemsRef.current) return next;
    apply(next);
    if (!isGuest) {
      setSyncStatus((s) => (s === 'error' ? s : 'pending'));
      flushRef.current();
    }
    return next;
  }

  // Adds one item (same contract as useCloudLedger.add, which needs the server).
  async function add(item) {
    update((previous) => mergeRef.current(previous, [item]));
    return item;
  }

  return { ready, items, itemsRef, update, add, error, syncStatus, syncNow: () => flushRef.current() };
}
