export const EARTH_RADIUS_METERS = 6371000;

export const DEFAULT_WALK_GOALS = Object.freeze({
  steps: 1000,
  durationSeconds: 30 * 60,
  distanceMeters: 2000,
});

export const DEFAULT_LOCATION_FILTER = Object.freeze({
  maximumAccuracyMeters: 50,
  minimumDistanceMeters: 3,
  maximumSpeedMetersPerSecond: 8,
});

export function clamp(value, minimum, maximum) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return minimum;
  }

  return Math.min(Math.max(numericValue, minimum), maximum);
}

export function normalizeElapsedSeconds(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? Math.max(0, Math.floor(numericValue)) : 0;
}

// Lives in walkMath so walkSession (and its tests) can share it.
export { formatElapsedTime } from '../../services/walkMath';

export function calculateElapsedSeconds({
  startedAtMs,
  nowMs,
  accumulatedPauseMs = 0,
  pausedAtMs = null,
  endedAtMs = null,
}) {
  if (!Number.isFinite(startedAtMs)) {
    return 0;
  }

  const effectiveEndMs = Number.isFinite(endedAtMs) ? endedAtMs : nowMs;

  if (!Number.isFinite(effectiveEndMs)) {
    return 0;
  }

  const currentPauseMs = Number.isFinite(pausedAtMs)
    ? Math.max(0, effectiveEndMs - pausedAtMs)
    : 0;
  const activeDurationMs = (
    effectiveEndMs
    - startedAtMs
    - Math.max(0, accumulatedPauseMs)
    - currentPauseMs
  );
  return normalizeElapsedSeconds(activeDurationMs / 1000);
}

export function calculateProgress(currentValue, goalValue) {
  const current = Number(currentValue);
  const goal = Number(goalValue);

  if (!Number.isFinite(current) || !Number.isFinite(goal) || goal <= 0) {
    return 0;
  }

  return clamp(current / goal, 0, 1);
}

export function isValidCoordinate(point) {
  return Boolean(
    point
      && Number.isFinite(point.latitude)
      && Number.isFinite(point.longitude)
      && point.latitude >= -90
      && point.latitude <= 90
      && point.longitude >= -180
      && point.longitude <= 180,
  );
}

function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

export function haversineDistanceMeters(start, end) {
  if (!isValidCoordinate(start) || !isValidCoordinate(end)) {
    return 0;
  }

  const latitudeDelta = toRadians(end.latitude - start.latitude);
  const longitudeDelta = toRadians(end.longitude - start.longitude);
  const startLatitude = toRadians(start.latitude);
  const endLatitude = toRadians(end.latitude);

  const haversine = (
    Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(startLatitude)
      * Math.cos(endLatitude)
      * Math.sin(longitudeDelta / 2) ** 2
  );

  const angularDistance = 2 * Math.atan2(
    Math.sqrt(haversine),
    Math.sqrt(Math.max(0, 1 - haversine)),
  );

  return EARTH_RADIUS_METERS * angularDistance;
}

export function evaluateLocationPoint(previousPoint, nextPoint, options = {}) {
  const config = { ...DEFAULT_LOCATION_FILTER, ...options };

  if (!isValidCoordinate(nextPoint)) {
    return { accepted: false, reason: 'invalid-coordinate', distanceMeters: 0 };
  }

  if (
    Number.isFinite(nextPoint.accuracy)
    && nextPoint.accuracy > config.maximumAccuracyMeters
  ) {
    return { accepted: false, reason: 'low-accuracy', distanceMeters: 0 };
  }

  if (!isValidCoordinate(previousPoint)) {
    return { accepted: true, reason: 'first-point', distanceMeters: 0 };
  }

  const distanceMeters = haversineDistanceMeters(previousPoint, nextPoint);

  if (distanceMeters < config.minimumDistanceMeters) {
    return { accepted: false, reason: 'gps-jitter', distanceMeters: 0 };
  }

  if (Number.isFinite(previousPoint.timestamp) && Number.isFinite(nextPoint.timestamp)) {
    const durationSeconds = (nextPoint.timestamp - previousPoint.timestamp) / 1000;

    if (durationSeconds <= 0) {
      return { accepted: false, reason: 'non-monotonic-time', distanceMeters: 0 };
    }

    if (distanceMeters / durationSeconds > config.maximumSpeedMetersPerSecond) {
      return { accepted: false, reason: 'implausible-speed', distanceMeters: 0 };
    }
  }

  return { accepted: true, reason: 'accepted', distanceMeters };
}

export function buildWalkTasks({
  steps = 0,
  elapsedSeconds = 0,
  distanceMeters = 0,
  goals = DEFAULT_WALK_GOALS,
}) {
  const normalizedSteps = Math.max(0, Math.floor(Number(steps) || 0));
  const normalizedElapsed = normalizeElapsedSeconds(elapsedSeconds);
  const normalizedDistance = Math.max(0, Number(distanceMeters) || 0);

  return [
    {
      id: 'steps',
      label: `Take ${goals.steps.toLocaleString()} steps`,
      current: normalizedSteps,
      goal: goals.steps,
      progress: calculateProgress(normalizedSteps, goals.steps),
      complete: normalizedSteps >= goals.steps,
    },
    {
      id: 'duration',
      label: `Walk for ${Math.round(goals.durationSeconds / 60)} minutes`,
      current: normalizedElapsed,
      goal: goals.durationSeconds,
      progress: calculateProgress(normalizedElapsed, goals.durationSeconds),
      complete: normalizedElapsed >= goals.durationSeconds,
    },
    {
      id: 'distance',
      label: `Cover ${(goals.distanceMeters / 1000).toFixed(1)} km`,
      current: normalizedDistance,
      goal: goals.distanceMeters,
      progress: calculateProgress(normalizedDistance, goals.distanceMeters),
      complete: normalizedDistance >= goals.distanceMeters,
    },
  ];
}

export function summarizeWalkSession(session, nowMs = Date.now()) {
  const elapsedSeconds = calculateElapsedSeconds({
    startedAtMs: session.startedAtMs,
    nowMs,
    accumulatedPauseMs: session.accumulatedPauseMs,
    pausedAtMs: session.pausedAtMs,
    endedAtMs: session.endedAtMs,
  });
  const tasks = buildWalkTasks({
    steps: session.steps,
    elapsedSeconds,
    distanceMeters: session.distanceMeters,
    goals: session.goals || DEFAULT_WALK_GOALS,
  });
  const completedTaskCount = tasks.filter((task) => task.complete).length;

  return {
    mode: session.mode,
    steps: Math.max(0, Math.floor(Number(session.steps) || 0)),
    elapsedSeconds,
    distanceMeters: Math.max(0, Number(session.distanceMeters) || 0),
    completedTaskCount,
    totalTaskCount: tasks.length,
    pointsEarned: completedTaskCount * 10,
    tasks,
  };
}
