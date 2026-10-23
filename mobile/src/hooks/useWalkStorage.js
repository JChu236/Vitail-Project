import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';
import { dayKey } from '../services/walkMath';
import {
  DEFAULT_GOAL_KM,
  UPLOAD_WINDOW_DAYS,
  addDistance,
  changeGoal,
  journalFromLegacy,
  limitToRecentDays,
  mergeWalkState,
  newDeviceId,
  validJournal,
} from '../services/walkCloudState';

const SYNC_INTERVAL_MS = 5000;

// Walks are saved on the phone first, then uploaded to users/{uid}/walkState/summary.
// syncStatus: 'pending' | 'syncing' | 'synced' | 'error'.
export default function useWalkStorage(storageId) {
  const key = `vitail:walkCloud:v2:${storageId}`;
  const [journal, setJournal] = useState(null);
  const [remote, setRemote] = useState({});
  const [error, setError] = useState('');
  const [syncStatus, setSyncStatus] = useState('pending');
  const latest = useRef(null); // journal in memory
  const saved = useRef(null); // journal already written to the phone
  const uploaded = useRef(''); // journal last confirmed by Firestore
  const writes = useRef(Promise.resolve());
  const flushRef = useRef(() => {});

  const state = useMemo(
    () =>
      journal
        ? mergeWalkState(remote, journal)
        : { goal: { km: DEFAULT_GOAL_KM, at: 0 }, days: {}, totalWalkingPoints: 0 },
    [remote, journal],
  );
  const stateRef = useRef(state);
  latest.current = journal;
  stateRef.current = state;

  useEffect(() => {
    let disposed = false;
    (async () => {
      const [raw, v1Days, v1Goal, v1History] = await Promise.all([
        AsyncStorage.getItem(key),
        AsyncStorage.getItem(`vitail:walk:v1:${storageId}`),
        AsyncStorage.getItem(`vitail:dailyGoalKm:v1:${storageId}`),
        AsyncStorage.getItem(`vitail:goalHistory:v1:${storageId}`),
      ]);
      let loaded;
      let cachedRemote = {};
      if (raw) {
        const cached = JSON.parse(raw);
        loaded = cached.journal;
        cachedRemote = cached.remote || {};
      } else {
        loaded = journalFromLegacy(
          {
            days: JSON.parse(v1Days || '{}'),
            goalKm: Number(v1Goal),
            goalHistory: JSON.parse(v1History || '{}'),
          },
          newDeviceId(),
        );
      }
      if (!validJournal(loaded)) throw new Error('Invalid saved walks');
      // Dog setup still writes the suggested goal to the v1 key; use it until the owner edits the goal.
      const setupKm = Number(v1Goal);
      if (loaded.goal.at === 0 && v1Goal && Number.isFinite(setupKm) && setupKm > 0)
        loaded = { ...loaded, goal: { km: setupKm, at: 0 } };
      if (!disposed) {
        setRemote(cachedRemote);
        setJournal(loaded);
      }
    })().catch(() => {
      if (!disposed) setError('Could not load saved walks. Reload before starting to protect your daily points.');
    });
    return () => {
      disposed = true;
    };
  }, [key, storageId]);

  // Save on the phone before any upload, including the last cloud copy for offline restarts.
  useEffect(() => {
    if (!journal) return;
    const snapshot = journal;
    const value = JSON.stringify({ journal, remote });
    writes.current = writes.current
      // An earlier failed save (already reported below) mustn't block this one.
      .catch(() => {})
      .then(() => AsyncStorage.setItem(key, value))
      .then(() => {
        saved.current = snapshot;
      })
      .catch(() => setError('Walk data could not be saved on this device. Keep this page open and check storage.'));
  }, [journal, remote, key]);

  useEffect(() => {
    let disposed = false;
    let busy = false;
    const ref = doc(db, 'users', storageId, 'walkState', 'summary');
    const unsubscribe = onSnapshot(
      ref,
      (snapshot) => {
        if (!disposed && !snapshot.metadata.hasPendingWrites) setRemote(snapshot.exists() ? snapshot.data() : {});
      },
      () => {
        if (!disposed) setSyncStatus('error');
      },
    );

    async function flush() {
      if (busy || disposed) return;
      busy = true;
      try {
        await writes.current;
        const journalToSend = saved.current;
        const signature = JSON.stringify(journalToSend);
        if (!journalToSend) return;
        if (signature === uploaded.current) {
          // Nothing new; the cloud already has this journal (also clears an old listener error).
          setSyncStatus(JSON.stringify(latest.current) === signature ? 'synced' : 'pending');
          return;
        }
        setSyncStatus((s) => (s === 'error' ? s : 'syncing'));
        const merged = await runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(ref);
          const cloud = snapshot.exists() ? snapshot.data() : {};
          const now = Date.now();
          const recent = [...Array(UPLOAD_WINDOW_DAYS).keys()].map((n) => dayKey(now - n * 86400000));
          const next = limitToRecentDays(cloud, mergeWalkState(cloud, journalToSend), recent);
          // The rules work out "today" from the server clock in this time zone.
          transaction.set(ref, { ...next, tzOffsetMin: -new Date().getTimezoneOffset(), updatedAt: serverTimestamp() });
          return next;
        });
        if (disposed) return;
        uploaded.current = signature;
        setRemote(merged);
        setSyncStatus(JSON.stringify(latest.current) === signature ? 'synced' : 'pending');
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
  }, [storageId]);

  const markPending = () => {
    setSyncStatus((s) => (s === 'error' ? s : 'pending'));
  };

  function recordDistance(date, meters) {
    if (!Number.isFinite(meters) || meters <= 0) return;
    const current = stateRef.current;
    setJournal((previous) => previous && addDistance(previous, date, meters, current.days[date]?.goal || current.goal));
    markPending();
  }

  function setGoal(km, today) {
    if (!Number.isFinite(km) || km <= 0) return;
    const latestAt = stateRef.current.goal.at;
    setJournal((previous) => previous && changeGoal(previous, today, km, Date.now(), latestAt));
    markPending();
  }

  return {
    ready: !!journal,
    error,
    syncStatus,
    state,
    recordDistance,
    setGoal,
    syncNow: () => flushRef.current(),
  };
}
