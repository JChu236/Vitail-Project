import { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dayKey, measureSegment, validFix, walkingPoints, walkStreak } from '../services/walkMath';
import { watchWalkLocation } from '../services/walkLocation';

const WalkContext = createContext(null);
const emptySession = () => ({ meters: 0, startedAt: null, seconds: 0 });
const DEFAULT_DAILY_GOAL_KM = 4;

export function WalkProvider({ children, storageId }) {
  const [days, setDays] = useState({});
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [session, setSession] = useState(emptySession);
  const [position, setPosition] = useState(null);
  const [today, setToday] = useState(dayKey);
  const active = useRef(false);
  const generation = useRef(0);
  const subscription = useRef(null);
  const anchor = useRef(null);
  const lastFixAt = useRef(0);
  const writeQueue = useRef(Promise.resolve());
  const key = `vitail:walk:v1:${storageId}`;
  const [goalKm, setGoalKm] = useState(DEFAULT_DAILY_GOAL_KM);
  // date -> goal km that applied that day, so changing the goal never rewrites past streak days.
  const [goalHistory, setGoalHistory] = useState({});
  const [goalReady, setGoalReady] = useState(false);
  const goalKey = `vitail:dailyGoalKm:v1:${storageId}`;
  const goalHistoryKey = `vitail:goalHistory:v1:${storageId}`;

  useEffect(() => {
    let mounted = true;
    Promise.all([AsyncStorage.getItem(goalKey), AsyncStorage.getItem(goalHistoryKey)])
      .then(([rawGoal, rawHistory]) => {
        if (!mounted) return;
        const parsed = Number(rawGoal);
        if (rawGoal && Number.isFinite(parsed) && parsed > 0) setGoalKm(parsed);
        const history = JSON.parse(rawHistory || '{}');
        if (history && typeof history === 'object' && !Array.isArray(history)) setGoalHistory(history);
      })
      .catch(() => {})
      .finally(() => { if (mounted) setGoalReady(true); });
    return () => { mounted = false; };
  }, [goalKey, goalHistoryKey]);

  // Record the goal in effect today; today's entry follows any goal change made today.
  useEffect(() => {
    if (!goalReady || goalHistory[today] === goalKm) return;
    const next = { ...goalHistory, [today]: goalKm };
    setGoalHistory(next);
    AsyncStorage.setItem(goalHistoryKey, JSON.stringify(next)).catch(() => {});
  }, [goalReady, today, goalKm, goalHistory, goalHistoryKey]);

  function setDailyGoalKm(km) {
    setGoalKm(km);
    AsyncStorage.setItem(goalKey, String(km)).catch(() => {});
  }

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(key).then((raw) => {
      const data = raw ? JSON.parse(raw) : {};
      if (!data || typeof data !== 'object' || Array.isArray(data)
        || Object.entries(data).some(([date, meters]) => !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(meters) || meters < 0)) {
        throw new Error('Invalid saved walk data');
      }
      if (mounted) { setDays(data); setReady(true); }
    }).catch(() => { if (mounted) setError('Could not load saved walks. Reload before starting to protect your daily points.'); });
    return () => {
      mounted = false;
      active.current = false;
      generation.current += 1;
      subscription.current?.remove();
    };
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    const snapshot = JSON.stringify(days);
    writeQueue.current = writeQueue.current.then(() => AsyncStorage.setItem(key, snapshot))
      .catch(() => setError('Walk data could not be saved on this device. Keep this page open and check storage.'));
  }, [days, ready, key]);

  useEffect(() => {
    const timer = setInterval(() => {
      setToday(dayKey());
      if (active.current) {
        setSession((s) => ({ ...s, seconds: s.startedAt ? Math.floor((Date.now() - s.startedAt) / 1000) : 0 }));
        if (lastFixAt.current && Date.now() - lastFixAt.current > 30000) {
          anchor.current = null;
          setStatus('locating');
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  function stopWalk() {
    active.current = false;
    generation.current += 1;
    subscription.current?.remove();
    subscription.current = null;
    anchor.current = null;
    setSession((s) => ({ ...s, seconds: s.startedAt ? Math.floor((Date.now() - s.startedAt) / 1000) : 0 }));
    setStatus('idle');
  }

  async function startWalk() {
    if (!ready || active.current) return;
    active.current = true;
    const token = ++generation.current;
    anchor.current = null;
    lastFixAt.current = Date.now();
    setPosition(null);
    setError('');
    setSession(emptySession());
    setStatus('locating');
    const fail = (message) => {
      if (token !== generation.current) return;
      stopWalk();
      setError(String(message));
    };
    try {
      const watcher = await watchWalkLocation((fix) => {
        if (!active.current || token !== generation.current) return;
        if (!validFix(fix)) { setStatus('locating'); return; }
        lastFixAt.current = Date.now();
        setPosition({ latitude: fix.coords.latitude, longitude: fix.coords.longitude, accuracy: fix.coords.accuracy });
        setStatus('walking');
        const segment = measureSegment(anchor.current, fix);
        anchor.current = segment.anchor;
        setSession((s) => ({ ...s, startedAt: s.startedAt ?? Date.now(), meters: s.meters + segment.meters }));
        const date = dayKey(fix.timestamp);
        setToday(dayKey());
        if (segment.meters > 0) setDays((previous) => ({ ...previous, [date]: (previous[date] || 0) + segment.meters }));
      }, fail);
      if (token !== generation.current) watcher.remove();
      else subscription.current = watcher;
    } catch (e) { fail(e.message || 'Unable to start location tracking.'); }
  }

  const dailyMeters = days[today] || 0;
  // Days walked before goal history existed are judged against the current goal.
  const { streak, todayActive } = walkStreak(days, (date) => goalHistory[date] ?? goalKm, today);
  return <WalkContext.Provider value={{ ready: ready && goalReady, status, error, session, position, startWalk, stopWalk,
    isWalking: status !== 'idle', dailyMeters, dailyPoints: walkingPoints(dailyMeters), streak, todayActive,
    dailyGoalKm: goalKm, setDailyGoalKm,
    totalPoints: Object.values(days).reduce((sum, meters) => sum + walkingPoints(meters), 0),
  }}>{children}</WalkContext.Provider>;
}

export function useWalk() {
  const value = useContext(WalkContext);
  if (!value) throw new Error('useWalk must be used within WalkProvider');
  return value;
}
