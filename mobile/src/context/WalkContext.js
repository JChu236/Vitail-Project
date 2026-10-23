import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { Pedometer } from 'expo-sensors';
import {
  AUTO_END_READINGS,
  dayKey,
  measureSegment,
  overSpeedCount,
  validCoordinate,
  validFix,
  walkingPoints,
  walkStreak,
} from '../services/walkMath';
import {
  awardPoints,
  dailyActivityPoints,
  STREAK_BONUSES,
  STREAK_BONUS_TYPES,
  streakBonusMessage,
} from '../services/pointsRules';
import { mergeWalks } from '../services/pointsCloudState';
import {
  backgroundUpdatesRunning,
  clearActiveWalk,
  drainQueuedFixes,
  isExpoGo,
  loadActiveWalk,
  locationProblem,
  reattachBackgroundTracking,
  saveActiveWalk,
  startWalkTracking,
} from '../services/walkTracker';
import {
  CHECKIN_TYPES,
  checkinAwardId,
  checkinBlockReason,
  makeCheckinId,
  nextCheckinDate,
  normalizeReference,
  validReference,
} from '../services/vetCouncilCheckins';
import { CODE_TAKEN } from '../services/referenceCodes';
import { PLACE_TYPES, checkInState } from '../services/places';
import { notifyWalkAutoEnded } from '../services/notifications';
import useWalkStorage from '../hooks/useWalkStorage';
import useCloudLedger from '../hooks/useCloudLedger';
import { useStableActions, useStableValue } from '../hooks/useStableValue';

const sortAwards = (list) => [...list].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
const sortCheckins = (list) => [...list].sort((x, y) => y.submittedAt - x.submittedAt);

const WalkContext = createContext(null);
// The walk in progress (distance, time, route) and the latest GPS position. Kept
// apart from WalkContext because they change every second during a walk, and
// only the Map and the check-in timers need them (see useWalkLive).
const WalkLiveContext = createContext(null);
const emptySession = () => ({ meters: 0, startedAt: null, seconds: 0, steps: 0, path: [] });

export function WalkProvider({ children, storageId }) {
  const storage = useWalkStorage(storageId);
  // Goal and streak awards (see POINTS_RULES.md), each saved to Firestore, where
  // the security rules check it.
  const points = useCloudLedger({ storageId, kind: 'awards', enabled: true, sort: sortAwards });
  // One record per finished walk (time, duration, distance, steps), for History.
  const walkRecords = useCloudLedger({ storageId, kind: 'walks', enabled: true, sort: (list) => mergeWalks([], list) });
  // Vet check / council registration check-ins, reviewed by the team.
  const checkinList = useCloudLedger({ storageId, kind: 'checkins', enabled: true, sort: sortCheckins });
  const pointRecords = points.items;
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [session, setSession] = useState(emptySession);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const [position, setPosition] = useState(null);
  const [today, setToday] = useState(dayKey);
  const [pedometerStatus, setPedometerStatus] = useState('UNAVAILABLE');
  const active = useRef(false);
  const sessionOpen = useRef(false);
  const elapsedMs = useRef(0);
  const runningSince = useRef(null);
  const stepSubscription = useRef(null);
  const stepCount = useRef(0);
  const generation = useRef(0);
  const subscription = useRef(null);
  const anchor = useRef(null);
  const lastFixAt = useRef(0);
  // Speed check: the last accepted fix and how many readings in a row were over 25 km/h.
  const lastAccepted = useRef(null);
  const overSpeed = useRef(0);
  const goalLockedRef = useRef(false);
  // How the current walk is tracked ('background' / 'foreground'), whether
  // background location was refused, the summary of the walk that just ended,
  // and a location problem to show ('denied' / 'off').
  const [trackingMode, setTrackingMode] = useState(null);
  const [backgroundDenied, setBackgroundDenied] = useState(false);
  const [endedWalk, setEndedWalk] = useState(null);
  const [locationIssue, setLocationIssue] = useState(null);
  const [restoredWalk, setRestoredWalk] = useState(false);
  const processFixRef = useRef(null);
  const stopWalkRef = useRef(null);
  const dailyMetersRef = useRef(0);
  const {
    state: { days, goal },
    recordDistance,
  } = storage;
  const ready = storage.ready && points.ready && walkRecords.ready;
  const goalKm = goal.km;

  useEffect(
    () => () => {
      active.current = false;
      generation.current += 1;
      subscription.current?.remove();
      stepSubscription.current?.remove();
    },
    [],
  );

  // Once today's goal is met (or its bonus earned), the goal is locked until
  // tomorrow, so it can't be raised to "un-meet" a goal that's been rewarded.
  function setDailyGoalKm(km) {
    if (goalLockedRef.current) return;
    storage.setGoal(km, dayKey());
  }

  function syncNow() {
    storage.syncNow();
    points.syncNow();
    walkRecords.syncNow();
  }

  // `onRejected` is called if the server later refuses the award (Firestore then
  // takes it back off the list).
  function commitReward(event, onRejected) {
    // awardPoints checks the limits against the latest ledger, including other phones' awards.
    let outcome = { awarded: 0, reason: null };
    points.update((records) => {
      const result = awardPoints(records, event);
      outcome = { awarded: result.awarded, reason: result.reason };
      return result.awarded ? result.records : records;
    }, onRejected);
    return outcome;
  }

  // Goal and check-in awards have their own flows below; this is for verified events only.
  function claimVerifiedReward(event) {
    if (!ready) return { awarded: 0, reason: 'Points are still loading' };
    if (event?.type === 'daily_goal' || event?.type === 'venue_checkin' || STREAK_BONUS_TYPES.includes(event?.type)) {
      return { awarded: 0, reason: 'Goal, check-in and streak points have their own flows' };
    }
    return commitReward(event);
  }

  // Check-in at a dog park, restaurant or cafe: +12 pts, once a day. Needs a
  // reading inside the place's area after staying the place's minimum time
  // (`visit` from usePlaceVisits). For signed-in accounts the rules check the
  // stay again with the server's clock; `onRejected` is called if it doesn't agree.
  function claimVenueCheckIn(place, fix, visit, open, onRejected) {
    if (!ready) return { awarded: 0, reason: 'Points are still loading' };
    const now = Date.now();
    const fresh = Number.isFinite(fix?.timestamp) && Math.abs(now - fix.timestamp) <= 60000;
    if (!PLACE_TYPES[place?.type] || typeof place?.id !== 'string' || !validCoordinate(place) || !fresh) {
      return { awarded: 0, reason: 'We need a fresh location reading at the place.' };
    }
    const state = checkInState(place, { fix, visit, open, checkedInToday: null, now });
    if (state.kind !== 'ready') {
      return {
        awarded: 0,
        reason: state.kind === 'waiting' ? 'Stay a little longer to check in.' : "You're not at this place.",
      };
    }
    return commitReward(
      { type: 'venue_checkin', id: `venue:${dayKey()}`, venueId: place.id, verified: true },
      onRejected,
    );
  }

  // Once the team approves a check-in, add its points (once; the rules check the
  // check-in really is approved). Yearly limits still apply via awardPoints.
  const checkins = checkinList.items;
  // The same functions every render (each runs the latest version), for the
  // effects below that should re-run on data changes, not on every render.
  const internal = useStableActions({ commitReward, haltTracking, beginTracking });
  useEffect(() => {
    if (!ready || !checkinList.ready) return;
    for (const checkin of checkins) {
      if (checkin.status !== 'approved' || !CHECKIN_TYPES[checkin.type]) continue;
      internal.commitReward({
        type: checkin.type,
        id: checkinAwardId(checkin.id),
        checkinId: checkin.id,
        verified: true,
        ...(checkin.type === 'council_registration' ? { cycleId: checkin.reference } : {}),
      });
    }
  }, [ready, checkinList.ready, checkins, internal]);

  // Sends a vet check-up or council registration reference number for review.
  async function submitCheckin(type, reference) {
    if (!ready || !checkinList.ready) throw new Error('Still loading. Try again in a moment.');
    const blocked = checkinBlockReason(type, checkins, pointRecords);
    if (blocked) throw new Error(blocked);
    if (!validReference(reference))
      throw new Error('Enter the reference number: 3 to 40 letters, numbers, spaces, / or -.');
    // Each check-in gets its own code (VC… / CR…); if it's somehow taken, make another.
    const used = checkins.map((c) => c.id);
    for (let attempt = 0; ; attempt += 1) {
      const checkin = { id: makeCheckinId(type, used), type, reference: normalizeReference(reference) };
      try {
        await checkinList.submit(checkin);
        return { ...checkin, code: checkin.id };
      } catch (err) {
        if (err?.code !== CODE_TAKEN || attempt >= 4) throw err;
        used.push(checkin.id);
      }
    }
  }

  // date -> meters across every phone; days from other phones come from the cloud copy.
  // Worked out again only when the walk days change, not on every timer tick.
  const metersByDay = useMemo(() => {
    const result = {};
    for (const [date, day] of Object.entries(days)) {
      if (Number.isFinite(day?.meters) && day.meters > 0) result[date] = day.meters;
    }
    return result;
  }, [days]);
  const dailyMeters = metersByDay[today] || 0;
  dailyMetersRef.current = dailyMeters;
  const goalKmFor = useCallback((date) => days[date]?.goal?.km ?? goalKm, [days, goalKm]);
  const todayGoalKm = goalKmFor(today);
  const { streak, todayActive } = useMemo(
    () => walkStreak(metersByDay, goalKmFor, today),
    [metersByDay, goalKmFor, today],
  );
  const goalLocked = todayActive || pointRecords.some((r) => r.type === 'daily_goal' && r.date === today);
  goalLockedRef.current = goalLocked;

  // Award the +20 goal bonus once per day, as soon as today's goal is met.
  useEffect(() => {
    if (!ready || dailyMeters < todayGoalKm * 1000) return;
    internal.commitReward({ type: 'daily_goal', id: `goal:${today}`, verified: true });
  }, [ready, dailyMeters, todayGoalKm, today, internal]);

  // Award each streak milestone the first time the streak reaches it (once per account).
  useEffect(() => {
    if (!ready) return;
    for (const bonus of STREAK_BONUSES) {
      if (streak >= bonus.days) internal.commitReward({ type: bonus.type, id: `streak:${bonus.days}`, verified: true });
    }
  }, [ready, streak, internal]);

  useEffect(() => {
    let ticks = 0;
    const timer = setInterval(() => {
      setToday(dayKey());
      if (active.current) {
        setSession((s) => ({ ...s, seconds: elapsedSeconds() }));
        if (lastFixAt.current && Date.now() - lastFixAt.current > 30000) {
          anchor.current = null;
          setStatus('locating');
        }
        // Every 10 s, check location hasn't been switched off or revoked mid-walk;
        // if it has, pause the walk (so nothing is lost) and say what to do.
        ticks += 1;
        if (ticks % 10 === 0) {
          locationProblem().then((problem) => {
            if (!problem || !active.current) return;
            internal.haltTracking(true);
            setLocationIssue(problem);
            setError(
              problem === 'denied'
                ? 'Location access was turned off, so your walk is paused. Allow location for Vitail, then resume.'
                : 'Location services are off, so your walk is paused. Turn location on, then resume.',
            );
          });
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [internal]);

  function elapsedSeconds() {
    return Math.floor(
      (elapsedMs.current + (runningSince.current === null ? 0 : Math.max(0, Date.now() - runningSince.current))) / 1000,
    );
  }

  function haltTracking(paused) {
    if (runningSince.current !== null) elapsedMs.current += Math.max(0, Date.now() - runningSince.current);
    runningSince.current = null;
    active.current = false;
    generation.current += 1;
    subscription.current?.remove();
    subscription.current = null;
    stepSubscription.current?.remove();
    stepSubscription.current = null;
    anchor.current = null;
    setSession((s) => ({ ...s, seconds: elapsedSeconds() }));
    sessionOpen.current = paused;
    setStatus(paused ? 'paused' : 'idle');
  }

  // Saves the walk that just ended, if it covered any distance.
  function recordWalk() {
    const s = sessionRef.current;
    if (!Number.isFinite(s.startedAt) || !(s.meters > 0)) return;
    const walk = {
      id: `walk:${s.startedAt}`,
      date: dayKey(s.startedAt),
      startedAt: s.startedAt,
      endedAt: Date.now(),
      seconds: elapsedSeconds(),
      meters: Math.floor(s.meters),
      steps: s.steps || 0,
    };
    walkRecords.update((list) => (list.some((w) => w.id === walk.id) ? list : mergeWalks(list, [walk])));
  }

  // Ends the walk and saves it. `reason` is 'stopped' (the Stop button) or
  // 'too-fast' (ended automatically above 25 km/h). The summary is shown on the Map tab.
  function stopWalk(reason = 'stopped') {
    if (!sessionOpen.current) return;
    const s = sessionRef.current;
    const seconds = elapsedSeconds();
    const dayMeters = dailyMetersRef.current;
    recordWalk();
    haltTracking(false);
    setEndedWalk({
      reason,
      meters: s.meters,
      seconds,
      at: Date.now(),
      points: walkingPoints(dayMeters) - walkingPoints(Math.max(0, dayMeters - s.meters)),
    });
    setTrackingMode(null);
    clearActiveWalk();
    // Ended while the app was in the background: let the user know straight away.
    if (reason === 'too-fast' && AppState.currentState !== 'active') notifyWalkAutoEnded();
    // Upload straight away rather than waiting for the next sync tick.
    syncNow();
  }
  stopWalkRef.current = stopWalk;
  function pauseWalk() {
    if (active.current) haltTracking(true);
  }
  function resumeWalk() {
    if (sessionOpen.current && !active.current) {
      setLocationIssue(null);
      beginTracking(true);
    }
  }
  function startWalk() {
    if (!sessionOpen.current) {
      setEndedWalk(null);
      setRestoredWalk(false);
      beginTracking(false);
    }
  }

  // Handles one GPS fix: live, or saved by the background task while the app
  // was closed (`replay`, checked against its own time rather than now).
  function processFix(fix, replay = false) {
    if (!active.current) return;
    if (!validFix(fix, replay ? fix.timestamp : Date.now())) {
      if (!replay) setStatus('locating');
      return;
    }
    overSpeed.current = overSpeedCount(overSpeed.current, lastAccepted.current, fix);
    lastAccepted.current = fix;
    if (overSpeed.current >= AUTO_END_READINGS) {
      stopWalkRef.current?.('too-fast');
      return;
    }
    lastFixAt.current = Date.now();
    setPosition({ latitude: fix.coords.latitude, longitude: fix.coords.longitude, accuracy: fix.coords.accuracy });
    setStatus('walking');
    const segment = measureSegment(anchor.current, fix);
    anchor.current = segment.anchor;
    const grow = (s) => ({
      ...s,
      startedAt: s.startedAt ?? Date.now(),
      meters: s.meters + segment.meters,
      path:
        segment.anchor === fix
          ? [...s.path, { latitude: fix.coords.latitude, longitude: fix.coords.longitude }]
          : s.path,
    });
    // Kept up to date straight away too, so a walk that ends partway through
    // replaying saved fixes is recorded with all of them.
    sessionRef.current = grow(sessionRef.current);
    setSession(grow);
    setToday(dayKey());
    if (segment.meters > 0) {
      if (dayKey(fix.timestamp) === dayKey()) dailyMetersRef.current += segment.meters;
      recordDistance(dayKey(fix.timestamp), segment.meters);
    }
  }
  processFixRef.current = processFix;

  // Saves the walk in progress as it goes, so it can be restored if the app closes.
  useEffect(() => {
    if (status === 'idle' || !sessionOpen.current || !Number.isFinite(session.startedAt)) return;
    saveActiveWalk({
      storageId,
      status,
      mode: trackingMode,
      startedAt: session.startedAt,
      meters: session.meters,
      path: session.path,
      steps: session.steps || 0,
      savedAt: Date.now(),
      elapsedMs:
        elapsedMs.current + (runningSince.current === null ? 0 : Math.max(0, Date.now() - runningSince.current)),
    });
    // Not on every timer tick (session.seconds): only when the walk itself changes.
  }, [storageId, status, session.startedAt, session.meters, session.path, session.steps, trackingMode]);

  // A walk that was in progress when the app closed: restore it and carry on.
  const restoreChecked = useRef(false);
  useEffect(() => {
    if (!ready || restoreChecked.current) return;
    restoreChecked.current = true;
    (async () => {
      const saved = await loadActiveWalk();
      if (!saved || saved.storageId !== storageId || !Number.isFinite(saved.startedAt)) return;
      const stillTracking = await backgroundUpdatesRunning();
      // Time kept running if the phone kept tracking in the background.
      elapsedMs.current =
        (saved.elapsedMs || 0) +
        (stillTracking && saved.status !== 'paused' ? Math.max(0, Date.now() - saved.savedAt) : 0);
      stepCount.current = saved.steps || 0;
      const restored = {
        ...emptySession(),
        startedAt: saved.startedAt,
        meters: saved.meters || 0,
        path: saved.path || [],
        steps: saved.steps || 0,
        seconds: Math.floor(elapsedMs.current / 1000),
      };
      sessionRef.current = restored;
      setSession(restored);
      sessionOpen.current = true;
      setRestoredWalk(true);
      if (saved.status === 'paused') {
        await drainQueuedFixes();
        setStatus('paused');
        return;
      }
      if (stillTracking) {
        const token = ++generation.current;
        active.current = true;
        runningSince.current = Date.now();
        lastFixAt.current = Date.now();
        subscription.current = reattachBackgroundTracking((fix) => {
          if (token === generation.current) processFixRef.current?.(fix);
        });
        setTrackingMode('background');
        setStatus('locating');
        for (const fix of await drainQueuedFixes()) processFixRef.current?.(fix, true);
        startPedometer(token);
      } else {
        // Background tracking stopped while the app was closed (e.g. it detected
        // vehicle speed). Replay what it saved; that ends the walk if it was too fast.
        const queued = await drainQueuedFixes();
        if (queued.length) {
          elapsedMs.current += Math.max(0, queued[queued.length - 1].timestamp - (saved.savedAt || Date.now()));
          active.current = true;
          lastAccepted.current = null;
          overSpeed.current = 0;
          anchor.current = null;
          for (const fix of queued) processFixRef.current?.(fix, true);
          if (!sessionOpen.current) return;
          active.current = false;
        }
        internal.beginTracking(true);
      }
    })();
  }, [ready, storageId, internal]);

  async function startPedometer(token) {
    if (Platform.OS === 'web') {
      setPedometerStatus('UNAVAILABLE');
      return;
    }
    try {
      if (!(await Pedometer.isAvailableAsync())) {
        setPedometerStatus('UNAVAILABLE');
        return;
      }
      const permission = await Pedometer.requestPermissionsAsync();
      if (token !== generation.current || !active.current) return;
      if (!permission.granted) {
        setPedometerStatus('DENIED');
        return;
      }
      const base = stepCount.current;
      stepSubscription.current = Pedometer.watchStepCount(({ steps }) => {
        if (token !== generation.current || !active.current) return;
        stepCount.current = base + steps;
        setSession((s) => ({ ...s, steps: stepCount.current }));
      });
      setPedometerStatus('LIVE');
    } catch {
      if (token === generation.current) setPedometerStatus('UNAVAILABLE');
    }
  }

  async function beginTracking(resuming) {
    if (!ready || active.current) return;
    active.current = true;
    sessionOpen.current = true;
    const token = ++generation.current;
    anchor.current = null;
    lastFixAt.current = Date.now();
    setPosition(null);
    setError('');
    if (!resuming) {
      elapsedMs.current = 0;
      stepCount.current = 0;
      setSession({ ...emptySession(), startedAt: Date.now() });
    }
    // The session timer starts on Start/Resume, independently of GPS availability.
    runningSince.current = Date.now();
    startPedometer(token);
    setStatus('locating');
    lastAccepted.current = null;
    overSpeed.current = 0;
    setLocationIssue(null);
    const fail = (message) => {
      if (token !== generation.current) return;
      haltTracking(resuming);
      const text = String(message);
      setLocationIssue(/denied|permission/i.test(text) ? 'denied' : /services|turn on/i.test(text) ? 'off' : null);
      setError(text);
    };
    try {
      const tracker = await startWalkTracking((fix) => {
        if (!active.current || token !== generation.current) return;
        processFixRef.current?.(fix);
      }, fail);
      if (token !== generation.current) tracker.remove();
      else {
        subscription.current = tracker;
        setTrackingMode(tracker.mode);
        setBackgroundDenied(tracker.backgroundDenied);
      }
    } catch (e) {
      fail(e.message || 'Unable to start location tracking.');
    }
  }

  // One status for the Home screen: the least-synced of walks and points.
  const SYNC_ORDER = ['error', 'syncing', 'pending', 'synced', 'local'];
  const syncStatus = [storage.syncStatus, points.syncStatus, walkRecords.syncStatus].sort(
    (a, b) => SYNC_ORDER.indexOf(a) - SYNC_ORDER.indexOf(b),
  )[0];

  // Today's points by kind, and the total ever earned.
  const totals = useMemo(() => {
    const todayRecords = pointRecords.filter((r) => r.date === today);
    const sum = (records) => records.reduce((total, r) => total + r.points, 0);
    return {
      dailyActivityPoints: dailyActivityPoints(dailyMeters, pointRecords, today),
      dailyGoalPoints: todayRecords.some((r) => r.type === 'daily_goal') ? 20 : 0,
      dailyCheckInPoints: todayRecords.some((r) => r.type === 'venue_checkin') ? 12 : 0,
      dailyVerificationPoints: sum(todayRecords.filter((r) => ['vet_check', 'council_registration'].includes(r.type))),
      dailyStreakBonusPoints: sum(todayRecords.filter((r) => STREAK_BONUS_TYPES.includes(r.type))),
      streakMessage: streakBonusMessage(streak, pointRecords, today),
      totalPoints:
        Object.values(metersByDay).reduce((total, meters) => total + walkingPoints(meters), 0) + sum(pointRecords),
    };
  }, [pointRecords, metersByDay, dailyMeters, streak, today]);

  const blockReasonFor = useCallback(
    (type) => checkinBlockReason(type, checkins, pointRecords),
    [checkins, pointRecords],
  );
  const nextDateFor = useCallback((type) => nextCheckinDate(type, checkins, pointRecords), [checkins, pointRecords]);

  // Same functions every render (each runs the latest version), so they don't
  // make the screens using them redraw.
  const actions = useStableActions({
    startWalk,
    stopWalk: () => stopWalk('stopped'),
    pauseWalk,
    resumeWalk,
    clearError: () => setError(''),
    dismissEndedWalk: () => setEndedWalk(null),
    setDailyGoalKm,
    syncNow,
    claimVerifiedReward,
    claimVenueCheckIn,
    submitCheckin,
  });

  const value = useStableValue({
    ...actions,
    ...totals,
    ready,
    status,
    error: error || storage.error || points.error || walkRecords.error,
    pedometerStatus,
    isPaused: status === 'paused',
    trackingMode,
    backgroundDenied,
    isExpoGo,
    endedWalk,
    locationIssue,
    restoredWalk,
    isWalking: status !== 'idle',
    dailyMeters,
    dailyPoints: walkingPoints(dailyMeters),
    streak,
    todayActive,
    dailyGoalKm: goalKm,
    goalLocked,
    syncStatus,
    pointRecords,
    checkins,
    checkinsReady: checkinList.ready,
    checkinsError: checkinList.error,
    checkinBlockReason: blockReasonFor,
    nextCheckinDate: nextDateFor,
    walkDays: metersByDay,
    goalKmFor,
    walks: walkRecords.items,
  });
  const live = useMemo(() => ({ session, position }), [session, position]);

  return (
    <WalkContext.Provider value={value}>
      <WalkLiveContext.Provider value={live}>{children}</WalkLiveContext.Provider>
    </WalkContext.Provider>
  );
}

export function useWalk() {
  const value = useContext(WalkContext);
  if (!value) throw new Error('useWalk must be used within WalkProvider');
  return value;
}

// { session, position }: the walk in progress and the latest GPS position.
export function useWalkLive() {
  const value = useContext(WalkLiveContext);
  if (!value) throw new Error('useWalkLive must be used within WalkProvider');
  return value;
}
