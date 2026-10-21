import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { dayKey, measureSegment, validFix, walkingPoints, walkStreak } from '../services/walkMath';
import { watchWalkLocation } from '../services/walkLocation';
import useWalkStorage from './useWalkStorage';

const WalkContext = createContext(null);
const emptySession = () => ({ meters: 0, startedAt: null, seconds: 0 });

export function WalkProvider({ children, storageId }) {
  const storage = useWalkStorage(storageId);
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
  const { ready, state: { days, goal }, recordDistance, syncNow } = storage;
  const goalKm = goal.km;

  function setDailyGoalKm(km) {
    storage.setGoal(km, dayKey());
  }

  useEffect(() => () => {
    active.current = false;
    generation.current += 1;
    subscription.current?.remove();
  }, []);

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
    // Upload straight away rather than waiting for the next sync tick.
    syncNow();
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
        if (segment.meters > 0) recordDistance(date, segment.meters);
      }, fail);
      if (token !== generation.current) watcher.remove();
      else subscription.current = watcher;
    } catch (e) { fail(e.message || 'Unable to start location tracking.'); }
  }

  // date -> meters across every phone; days from other phones come from the cloud copy.
  const metersByDay = {};
  for (const [date, day] of Object.entries(days)) {
    if (Number.isFinite(day?.meters) && day.meters > 0) metersByDay[date] = day.meters;
  }
  const dailyMeters = metersByDay[today] || 0;
  // Days without a recorded goal are judged against the current goal.
  const { streak, todayActive } = walkStreak(metersByDay, (date) => days[date]?.goal?.km ?? goalKm, today);
  return <WalkContext.Provider value={{ ready, status, error: error || storage.error, session, position, startWalk, stopWalk,
    isWalking: status !== 'idle', dailyMeters, dailyPoints: walkingPoints(dailyMeters), streak, todayActive,
    dailyGoalKm: goalKm, setDailyGoalKm, syncStatus: storage.syncStatus, syncNow,
    totalPoints: Object.values(metersByDay).reduce((sum, meters) => sum + walkingPoints(meters), 0),
  }}>{children}</WalkContext.Provider>;
}

export function useWalk() {
  const value = useContext(WalkContext);
  if (!value) throw new Error('useWalk must be used within WalkProvider');
  return value;
}
