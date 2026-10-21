import { formatElapsedTime } from './walkMath';

export const WALK_PHASE = Object.freeze({
  IDLE: 'idle',
  LOCATING: 'locating',
  TRACKING: 'tracking',
  PAUSED: 'paused',
  SUMMARY: 'summary',
  ERROR: 'error',
});

export const WALK_EVENT = Object.freeze({
  START_REQUESTED: 'START_REQUESTED',
  LOCATION_ACCEPTED: 'LOCATION_ACCEPTED',
  STEPS_UPDATED: 'STEPS_UPDATED',
  TICK: 'TICK',
  PAUSE_REQUESTED: 'PAUSE_REQUESTED',
  RESUME_REQUESTED: 'RESUME_REQUESTED',
  STOP_REQUESTED: 'STOP_REQUESTED',
  START_FAILED: 'START_FAILED',
  SUMMARY_DISMISSED: 'SUMMARY_DISMISSED',
  ERROR_DISMISSED: 'ERROR_DISMISSED',
});

export const WALK_TASK_GOALS = Object.freeze({
  steps: 1000,
  seconds: 15 * 60,
  meters: 2000,
});

export function createWalkSession(overrides = {}) {
  return {
    phase: WALK_PHASE.IDLE,
    meters: 0,
    steps: 0,
    seconds: 0,
    path: [],
    startedAt: null,
    pausedAt: null,
    accumulatedPauseMs: 0,
    endedAt: null,
    summary: null,
    error: '',
    ...overrides,
  };
}

export function isActiveWalkPhase(phase) {
  return phase === WALK_PHASE.LOCATING
    || phase === WALK_PHASE.TRACKING
    || phase === WALK_PHASE.PAUSED;
}

export function elapsedSeconds(session, now = Date.now()) {
  if (!Number.isFinite(session?.startedAt)) return 0;
  const end = Number.isFinite(session.endedAt) ? session.endedAt : now;
  const openPause = Number.isFinite(session.pausedAt) ? Math.max(0, end - session.pausedAt) : 0;
  return Math.max(0, Math.floor((
    end - session.startedAt - Math.max(0, session.accumulatedPauseMs) - openPause
  ) / 1000));
}

export function buildWalkTasks(session, goals = WALK_TASK_GOALS) {
  const steps = Math.max(0, Math.floor(Number(session?.steps) || 0));
  const seconds = Math.max(0, Math.floor(Number(session?.seconds) || 0));
  const meters = Math.max(0, Number(session?.meters) || 0);
  return [
    { id: 'steps', label: `Take ${goals.steps.toLocaleString()} steps`, current: steps, goal: goals.steps, complete: steps >= goals.steps },
    { id: 'time', label: `Walk for ${Math.floor(goals.seconds / 60)} minutes`, current: seconds, goal: goals.seconds, complete: seconds >= goals.seconds },
    { id: 'distance', label: `Walk ${(goals.meters / 1000).toFixed(1)} km`, current: meters, goal: goals.meters, complete: meters >= goals.meters },
  ];
}

export function createWalkSummary(session, pointsEarned = 0, endedAt = Date.now()) {
  const completedSession = {
    ...session,
    endedAt,
    seconds: elapsedSeconds({ ...session, endedAt }, endedAt),
  };
  const tasks = buildWalkTasks(completedSession);
  return {
    meters: Math.max(0, completedSession.meters),
    steps: Math.max(0, completedSession.steps),
    seconds: completedSession.seconds,
    formattedTime: formatElapsedTime(completedSession.seconds),
    pointsEarned: Math.max(0, Math.floor(Number(pointsEarned) || 0)),
    completedTasks: tasks.filter((task) => task.complete).length,
    totalTasks: tasks.length,
  };
}

function canReceiveTrackingData(phase) {
  return phase === WALK_PHASE.LOCATING || phase === WALK_PHASE.TRACKING;
}

export function walkSessionReducer(state, event) {
  switch (event.type) {
    case WALK_EVENT.START_REQUESTED:
      if (![WALK_PHASE.IDLE, WALK_PHASE.ERROR].includes(state.phase)) return state;
      return createWalkSession({ phase: WALK_PHASE.LOCATING });

    case WALK_EVENT.LOCATION_ACCEPTED: {
      if (!canReceiveTrackingData(state.phase) || !event.point) return state;
      const startedAt = state.startedAt ?? event.atMs;
      return {
        ...state,
        phase: WALK_PHASE.TRACKING,
        startedAt,
        meters: state.meters + Math.max(0, Number(event.meters) || 0),
        path: [...state.path, event.point].slice(-2500),
      };
    }

    case WALK_EVENT.STEPS_UPDATED:
      if (!canReceiveTrackingData(state.phase)) return state;
      return { ...state, steps: Math.max(0, Math.floor(Number(event.steps) || 0)) };

    case WALK_EVENT.TICK:
      if (!isActiveWalkPhase(state.phase)) return state;
      return { ...state, seconds: elapsedSeconds(state, event.atMs) };

    case WALK_EVENT.PAUSE_REQUESTED:
      if (![WALK_PHASE.LOCATING, WALK_PHASE.TRACKING].includes(state.phase)) return state;
      return {
        ...state,
        phase: WALK_PHASE.PAUSED,
        pausedAt: event.atMs,
        seconds: elapsedSeconds({ ...state, pausedAt: event.atMs }, event.atMs),
      };

    case WALK_EVENT.RESUME_REQUESTED:
      if (state.phase !== WALK_PHASE.PAUSED || !Number.isFinite(state.pausedAt)) return state;
      return {
        ...state,
        phase: WALK_PHASE.LOCATING,
        accumulatedPauseMs: Number.isFinite(state.startedAt)
          ? state.accumulatedPauseMs + Math.max(0, event.atMs - state.pausedAt)
          : state.accumulatedPauseMs,
        pausedAt: null,
      };

    case WALK_EVENT.STOP_REQUESTED: {
      if (!isActiveWalkPhase(state.phase)) return state;
      const summary = createWalkSummary(state, event.pointsEarned, event.atMs);
      return {
        ...state,
        phase: WALK_PHASE.SUMMARY,
        endedAt: event.atMs,
        pausedAt: null,
        seconds: summary.seconds,
        summary,
      };
    }

    case WALK_EVENT.START_FAILED:
      if (state.phase !== WALK_PHASE.LOCATING) return state;
      return createWalkSession({ phase: WALK_PHASE.ERROR, error: String(event.error || 'Unable to start walk tracking.') });

    case WALK_EVENT.SUMMARY_DISMISSED:
      return state.phase === WALK_PHASE.SUMMARY ? createWalkSession() : state;

    case WALK_EVENT.ERROR_DISMISSED:
      return state.phase === WALK_PHASE.ERROR ? createWalkSession() : state;

    default:
      return state;
  }
}
