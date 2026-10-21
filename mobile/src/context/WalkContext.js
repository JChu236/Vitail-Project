import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { importRewardClaims, validateRewardClaims, createRewardClaim, collectRewardClaim } from '../services/rewardLedger';
import { Pedometer } from 'expo-sensors';
import { dayKey, measureSegment, validCoordinate, validFix, walkingPoints } from '../services/walkMath';
import { getCurrentWalkLocation, shouldUseWebLocationFallback, watchWalkLocation } from '../services/walkLocation';
import { loadPointsLedger, recordWalk, recordClaim, removeWalkRecord, pointsBalance, totalEarned } from '../services/pointsLedger';
import {
  buildWalkTasks,
  createWalkSession,
  isActiveWalkPhase,
  WALK_EVENT,
  WALK_PHASE,
  walkSessionReducer,
} from '../services/walkSession';

const WalkContext = createContext(null);

function toMapPoint(fix) {
  const point = {
    latitude: fix?.coords?.latitude,
    longitude: fix?.coords?.longitude,
    accuracy: fix?.coords?.accuracy,
    speed: fix?.coords?.speed,
    timestamp: fix?.timestamp,
  };
  return validCoordinate(point) ? point : null;
}

export function WalkProvider({ children, storageId }) {
  const [days, setDays] = useState({});
  const [history, setHistory] = useState([]);
  const [rewardClaims, setRewardClaims] = useState([]);
  const ledgerRef = useRef({ version: 1, days: {}, entries: [] });
  const walkIdentity = useRef(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [position, setPosition] = useState(null);
  const [locationStatus, setLocationStatus] = useState('idle');
  const [locationSource, setLocationSource] = useState('expo');
  const [pedometerStatus, setPedometerStatus] = useState('idle');
  const [session, dispatch] = useReducer(walkSessionReducer, undefined, createWalkSession);
  const [today, setToday] = useState(dayKey);

  const sessionRef = useRef(session);
  const locationSourceRef = useRef('expo');
  const daysRef = useRef(days);
  const generation = useRef(0);
  const locationSubscription = useRef(null);
  const pedometerSubscription = useRef(null);
  const anchor = useRef(null);
  const lastFixAt = useRef(0);
  const stepOffset = useRef(0);
  const startingTotalPoints = useRef(0);
  const savingRef = useRef(false);
  const mountedRef = useRef(true);
  const writeQueue = useRef(Promise.resolve());
  const legacyKey = `vitail:walk:v1:${storageId}`;
  const key = `vitail:points:v1:${storageId}`;

  const sendEvent = useCallback((event) => {
    sessionRef.current = walkSessionReducer(sessionRef.current, event);
    dispatch(event);
  }, []);

  // Update refs with each event/write, not a later render effect: Stop may
  // arrive immediately after a sensor callback before React commits a render.
  const saveDays = useCallback((data, entries = ledgerRef.current.entries, claims = ledgerRef.current.rewardClaims || []) => {
    const snapshot = JSON.stringify({ version: 1, days: data, entries, rewardClaims: claims });
    const pending = writeQueue.current.then(() => AsyncStorage.setItem(key, snapshot));
    writeQueue.current = pending.catch(() => {});
    return pending;
  }, [key]);

  const activateWebLocationFallback = useCallback(() => {
    locationSubscription.current?.remove();
    locationSubscription.current = null;
    anchor.current = null;
    lastFixAt.current = Date.now();
    locationSourceRef.current = 'webview';
    setLocationSource('webview');
    setLocationStatus('locating');
    setError('');
  }, []);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(key).then(async (raw) => {
      const loaded = loadPointsLedger(raw, raw === null ? await AsyncStorage.getItem(legacyKey) : null);
      const data = importRewardClaims(loaded, loaded.rewardClaims === undefined ? await AsyncStorage.getItem(`vitail:reward-claims:v1:${storageId}`) : null);
      if (mounted) {
        ledgerRef.current = data; daysRef.current = data.days;
        setDays(data.days); setHistory(data.entries); setRewardClaims(data.rewardClaims); setReady(true);
      }
    }).catch(() => {
      if (mounted) setError('Could not load saved walks. Reload before starting to protect your daily points.');
    });
    return () => { mounted = false; };
  }, [key, legacyKey]);

  const stopDrivers = useCallback(() => {
    generation.current += 1;
    locationSubscription.current?.remove();
    pedometerSubscription.current?.remove();
    locationSubscription.current = null;
    pedometerSubscription.current = null;
    anchor.current = null;
  }, []);

  const startPedometer = useCallback(async (startingSteps = 0) => {
    const token = generation.current;
    stepOffset.current = Math.max(0, Math.floor(Number(startingSteps) || 0));
    setPedometerStatus('checking');
    try {
      const permission = await Pedometer.requestPermissionsAsync();
      if (token !== generation.current) return;
      if (!permission.granted) {
        setPedometerStatus('denied');
        return;
      }
      const available = await Pedometer.isAvailableAsync();
      if (token !== generation.current) return;
      if (!available) {
        setPedometerStatus('unavailable');
        return;
      }
      if (token !== generation.current) return;
      pedometerSubscription.current = Pedometer.watchStepCount(({ steps }) => {
        if (token !== generation.current) return;
        const raw = Math.max(0, Math.floor(Number(steps) || 0));
        sendEvent({
          type: WALK_EVENT.STEPS_UPDATED,
          steps: stepOffset.current + raw,
        });
      });
      setPedometerStatus('live');
    } catch {
      if (token === generation.current) setPedometerStatus('unavailable');
    }
  }, [sendEvent]);

  const failWalk = useCallback((token, locationError) => {
    if (token !== generation.current) return;
    if (shouldUseWebLocationFallback(locationError)) {
      activateWebLocationFallback();
      return;
    }
    stopDrivers();
    const text = String(locationError?.message || locationError || 'Unable to start location tracking.');
    setLocationStatus('error');
    setError(text);
    // A failed resume/live GPS update must not erase an existing walk.
    if (sessionRef.current.phase === WALK_PHASE.TRACKING
      || Number.isFinite(sessionRef.current.startedAt) || sessionRef.current.steps > 0) {
      sendEvent({ type: WALK_EVENT.PAUSE_REQUESTED, atMs: Date.now() });
      setPedometerStatus('paused');
    } else {
      sendEvent({ type: WALK_EVENT.START_FAILED, error: text });
    }
  }, [activateWebLocationFallback, sendEvent, stopDrivers]);

  const recordLocationFix = useCallback((fix) => {
    const point = toMapPoint(fix);
    if (!point) return;
    setPosition(point);

    if (!isActiveWalkPhase(sessionRef.current.phase)) {
      setLocationStatus('ready');
      return;
    }
    if (sessionRef.current.phase === WALK_PHASE.PAUSED) return;
    if (!validFix(fix)) {
      setLocationStatus('weak');
      return;
    }

    lastFixAt.current = Date.now();
    setLocationStatus('live');
    const segment = measureSegment(anchor.current, fix);
    anchor.current = segment.anchor;
    sendEvent({ type: WALK_EVENT.LOCATION_ACCEPTED, point, meters: segment.meters, atMs: Date.now() });
    if (segment.meters > 0) {
      const date = dayKey(fix.timestamp);
      setToday(dayKey());
      const next = { ...daysRef.current, [date]: (daysRef.current[date] || 0) + segment.meters };
      daysRef.current = next;
      ledgerRef.current = { ...ledgerRef.current, days: next };
      setDays(next);
      saveDays(next).catch(() => {
        if (mountedRef.current) setError('Walk data could not be saved. Keep this page open and retry End Walk.');
      });
    }
  }, [saveDays, sendEvent]);

  const startLocationDriver = useCallback(async () => {
    const token = generation.current;
    anchor.current = null;
    lastFixAt.current = Date.now();
    setLocationStatus('locating');
    try {
      const watcher = await watchWalkLocation((fix) => {
        if (token !== generation.current || locationSourceRef.current !== 'expo') return;
        recordLocationFix(fix);
      }, (message) => failWalk(token, message));
      if (token !== generation.current || locationSourceRef.current !== 'expo') watcher.remove();
      else locationSubscription.current = watcher;
    } catch (e) {
      failWalk(token, e);
    }
  }, [failWalk, recordLocationFix]);

  const acceptWebLocation = useCallback((point) => {
    if (locationSourceRef.current !== 'webview' || !validCoordinate(point)) return;
    recordLocationFix({
      coords: {
        latitude: point.latitude,
        longitude: point.longitude,
        accuracy: point.accuracy,
        speed: Number.isFinite(point.speed) ? point.speed : null,
      },
      timestamp: point.timestamp,
    });
  }, [recordLocationFix]);

  const reportWebLocationError = useCallback((message) => {
    if (locationSourceRef.current !== 'webview') return;
    setLocationStatus('error');
    setError(String(message || 'Unable to get location through the device WebView.'));
  }, []);

  const locateUser = useCallback(async () => {
    if (isActiveWalkPhase(sessionRef.current.phase)) return;
    if (locationSourceRef.current === 'webview') {
      setError('');
      setLocationStatus('locating');
      return;
    }
    const token = generation.current;
    setLocationStatus('locating');
    try {
      const fix = await getCurrentWalkLocation();
      if (token !== generation.current || isActiveWalkPhase(sessionRef.current.phase)) return;
      const point = toMapPoint(fix);
      if (!point) throw new Error('The device returned an invalid location.');
      setPosition(point);
      setLocationStatus('ready');
      setError('');
    } catch (e) {
      if (token !== generation.current || isActiveWalkPhase(sessionRef.current.phase)) return;
      if (shouldUseWebLocationFallback(e)) {
        activateWebLocationFallback();
        return;
      }
      setLocationStatus('error');
      setError(String(e.message || 'Unable to get your current location.'));
    }
  }, [activateWebLocationFallback]);

  const startWalk = useCallback(async () => {
    if (!ready || savingRef.current || ![WALK_PHASE.IDLE, WALK_PHASE.ERROR].includes(sessionRef.current.phase)) return;
    stopDrivers();
    generation.current += 1;
    startingTotalPoints.current = Object.values(daysRef.current).reduce((sum, meters) => sum + walkingPoints(meters), 0);
    walkIdentity.current = { id: `walk:${Date.now()}:${Math.random().toString(36).slice(2)}`, startedAt: Date.now() };
    setError('');
    setLocationStatus('locating');
    sendEvent({ type: WALK_EVENT.START_REQUESTED });
    await Promise.all([
      startPedometer(0),
      locationSourceRef.current === 'webview' ? Promise.resolve() : startLocationDriver(),
    ]);
  }, [ready, sendEvent, startLocationDriver, startPedometer, stopDrivers]);

  const pauseWalk = useCallback(() => {
    if (savingRef.current || ![WALK_PHASE.LOCATING, WALK_PHASE.TRACKING].includes(sessionRef.current.phase)) return;
    const atMs = Date.now();
    stopDrivers();
    setLocationStatus('paused');
    setPedometerStatus('paused');
    sendEvent({ type: WALK_EVENT.PAUSE_REQUESTED, atMs });
  }, [sendEvent, stopDrivers]);

  const resumeWalk = useCallback(async () => {
    if (savingRef.current || sessionRef.current.phase !== WALK_PHASE.PAUSED) return;
    const startingSteps = sessionRef.current.steps;
    generation.current += 1;
    setError('');
    setLocationStatus('locating');
    sendEvent({ type: WALK_EVENT.RESUME_REQUESTED, atMs: Date.now() });
    await Promise.all([
      startPedometer(startingSteps),
      locationSourceRef.current === 'webview' ? Promise.resolve() : startLocationDriver(),
    ]);
  }, [sendEvent, startLocationDriver, startPedometer]);

  const stopWalk = useCallback(async () => {
    if (savingRef.current || !isActiveWalkPhase(sessionRef.current.phase)) return;
    savingRef.current = true;
    setSaving(true);
    stopDrivers();
    setLocationStatus('paused');
    setPedometerStatus('paused');
    const atMs = Date.now();
    sendEvent({ type: WALK_EVENT.PAUSE_REQUESTED, atMs });
    try {
      // Final snapshot is queued after every accepted GPS segment. Do not
      // advertise completion if the device has not acknowledged this write.
      const total = totalEarned(daysRef.current);
      const pointsEarned = Math.max(0, total - startingTotalPoints.current);
      const completed = walkSessionReducer(sessionRef.current, { type: WALK_EVENT.STOP_REQUESTED, atMs, pointsEarned });
      const next = recordWalk(ledgerRef.current, { ...walkIdentity.current, endedAt: atMs,
        session: completed, points: pointsEarned });
      await saveDays(next.days, next.entries);
      if (!mountedRef.current) return;
      ledgerRef.current = next;
      setHistory(next.entries);
      setError('');
      setLocationStatus('idle');
      setPedometerStatus('idle');
      sendEvent({ type: WALK_EVENT.STOP_REQUESTED, atMs, pointsEarned: Math.max(0, total - startingTotalPoints.current) });
    } catch {
      if (mountedRef.current) setError('Walk data could not be saved. Your walk is paused. Keep this page open and retry End Walk.');
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  }, [saveDays, sendEvent, stopDrivers]);

  const claimReward = useCallback(async ({ merchant, item, cost, id }) => {
    if (!ready || savingRef.current || isActiveWalkPhase(sessionRef.current.phase)) {
      throw new Error('Finish your walk and wait for saving before claiming a reward.');
    }
    savingRef.current = true; setSaving(true);
    try {
      const next = recordClaim(ledgerRef.current, { id, atMs: Date.now(), merchant, item, cost });
      await saveDays(next.days, next.entries);
      if (!mountedRef.current) return;
      ledgerRef.current = next; setHistory(next.entries); setError('');
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  }, [ready, saveDays]);

  const deleteWalkRecord = useCallback(async (id) => {
    if (!ready || savingRef.current || isActiveWalkPhase(sessionRef.current.phase)) {
      throw new Error('Finish your walk and wait for saving before deleting a record.');
    }
    savingRef.current = true; setSaving(true);
    try {
      const next = removeWalkRecord(ledgerRef.current, id);
      if (next === ledgerRef.current) return;
      await saveDays(next.days, next.entries);
      if (!mountedRef.current) return;
      ledgerRef.current = next; setHistory(next.entries);
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  }, [ready, saveDays]);

  const updateRewardClaim = useCallback(async (action, request) => {
    if (!ready || savingRef.current || isActiveWalkPhase(sessionRef.current.phase)) {
      throw new Error('Finish your walk and wait for saving before updating a reward.');
    }
    savingRef.current = true; setSaving(true);
    try {
      const result = action === 'create'
        ? createRewardClaim(ledgerRef.current, { ...request, atMs: Date.now() })
        : collectRewardClaim(ledgerRef.current, request.claimId, Date.now());
      if (result.ledger !== ledgerRef.current) {
        validateRewardClaims(result.ledger.rewardClaims);
        await saveDays(result.ledger.days, result.ledger.entries, result.ledger.rewardClaims);
        if (!mountedRef.current) throw new Error('Account changed before completion.');
        ledgerRef.current = result.ledger;
        setHistory(result.ledger.entries); setRewardClaims(result.ledger.rewardClaims);
      }
      return result.claim;
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  }, [ready, saveDays]);

  const dismissSummary = useCallback(() => sendEvent({ type: WALK_EVENT.SUMMARY_DISMISSED }), [sendEvent]);
  const dismissError = useCallback(() => {
    setError('');
    sendEvent({ type: WALK_EVENT.ERROR_DISMISSED });
  }, [sendEvent]);

  useEffect(() => {
    const timer = setInterval(() => {
      setToday(dayKey());
      const current = sessionRef.current;
      if (isActiveWalkPhase(current.phase)) {
        sendEvent({ type: WALK_EVENT.TICK, atMs: Date.now() });
        if (current.phase !== WALK_PHASE.PAUSED
          && lastFixAt.current && Date.now() - lastFixAt.current > 30000) {
          anchor.current = null;
          setLocationStatus('locating');
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [sendEvent]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; stopDrivers(); };
  }, [stopDrivers]);

  const dailyMeters = days[today] || 0;
  const isWalking = isActiveWalkPhase(session.phase);
  const tasks = buildWalkTasks(session);

  return (
    <WalkContext.Provider value={{
      ready,
      saving,
      history,
      rewardClaims,
      updateRewardClaim,
      pointsBalance: pointsBalance({ days, entries: history }),
      claimReward,
      deleteWalkRecord,
      status: session.phase,
      error: error || session.error,
      session,
      position,
      locationStatus,
      locationSource,
      pedometerStatus,
      tasks,
      isWalking,
      dailyMeters,
      dailyPoints: walkingPoints(dailyMeters),
      totalPoints: Object.values(days).reduce((sum, meters) => sum + walkingPoints(meters), 0),
      locateUser,
      acceptWebLocation,
      reportWebLocationError,
      startWalk,
      pauseWalk,
      resumeWalk,
      stopWalk,
      dismissSummary,
      dismissError,
    }}>
      {children}
    </WalkContext.Provider>
  );
}

export function useWalk() {
  const value = useContext(WalkContext);
  if (!value) throw new Error('useWalk must be used within WalkProvider');
  return value;
}
