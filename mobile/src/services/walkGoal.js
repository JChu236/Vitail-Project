import {
  BASE_MINUTES_BY_SIZE,
  ENERGY_FACTOR,
  EXERCISE_LEVEL_FACTOR,
  FLOOR_CEILING_BY_ENERGY,
  AGE_FACTOR_ADULT,
  AGE_FACTOR_SENIOR,
  SENIOR_START_MONTHS_BY_SIZE,
  BRACHY_FACTOR,
  BRACHY_PACE_CAP,
  PACE_KMH_BY_SIZE,
  MAX_GOAL_KM,
  MIN_GOAL_KM,
  MIN_TARGET_MINUTES,
  BREED_SIZE_TO_CLASS,
  SIZE_WEIGHT_CUTOFFS_KG,
  GOAL_STEP_KM,
  SUMMER_MONTHS,
} from './walkGoalConfig';
import breeds from '../data/breeds.json';

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

// Floors to a multiple of `step`, guarding float error (e.g. 1.75/0.5 should
// never land on 3.4999999999 and floor to the wrong bucket).
function floorToStep(value, step) {
  return Math.floor((value + 1e-9) / step) * step;
}

function normalizeExerciseLevel(level) {
  return EXERCISE_LEVEL_FACTOR[level] ? level : 'moderate';
}

function lifeStageFor(ageMonths, sizeClass) {
  if (ageMonths < 12) return 'puppy';
  if (ageMonths >= SENIOR_START_MONTHS_BY_SIZE[sizeClass]) return 'senior';
  return 'adult';
}

// Puppy chart lookup in isolation — minutes for ONE session, independent of
// the adult-target cap (that's applied separately in walkGoalFromTraits).
export function puppyMinutesPerSession(ageMonths) {
  if (ageMonths < 3) return 10;
  return Math.min(60, 5 * ageMonths);
}

export function getBreedById(breedId) {
  if (!breedId || breedId === 'other') return null;
  return breeds.find((b) => b.id === breedId) || null;
}

// Five breeds.json size strings -> the 3 classes the formula uses. For a
// named breed this ignores weight entirely (per the breed's own size field).
// For 'other' or an unresolved breedId, falls back to the owner's weight,
// and to 'medium' if neither a breed nor a usable weight is available.
export function deriveSizeClass({ breedId, weightKg }) {
  const breed = getBreedById(breedId);
  const mapped = breed ? BREED_SIZE_TO_CLASS[breed.size] : null;
  if (mapped) return mapped;

  const weight = Number(weightKg);
  if (Number.isFinite(weight) && weight > 0) {
    if (weight < SIZE_WEIGHT_CUTOFFS_KG.SMALL_MAX_KG) return 'small';
    if (weight < SIZE_WEIGHT_CUTOFFS_KG.MEDIUM_MAX_KG) return 'medium';
    return 'large';
  }
  return 'medium';
}

// Resolves breed-derived traits without running the full minutes/km
// pipeline — used by DogProfileScreen's "Calculated" card (energy level,
// brachycephalic flag, size class) as well as suggestWalkGoal below, so both
// stay in sync with a single source of truth.
export function resolveBreedTraits({ breedId, weightKg, isBrachycephalic }) {
  const breed = getBreedById(breedId);
  const sizeClass = deriveSizeClass({ breedId, weightKg });
  const energy = breed && Number.isInteger(breed.energy) && breed.energy >= 1 && breed.energy <= 5 ? breed.energy : 3;
  const brachycephalic = typeof isBrachycephalic === 'boolean' ? isBrachycephalic : !!breed?.brachycephalic;
  const isDefault = !breed;
  return { breed, sizeClass, energy, brachycephalic, isDefault };
}

// Converts a minutes-per-day target into the final {km, minutes} the UI
// shows, applying pace, the 0.5km rounding rule, and the 5km cap. Shared by
// the main suggestion and by goalRangeFromTraits's min/max bounds below.
function minutesToGoal(rawMinutes, paceKmh) {
  const minutes = Math.max(MIN_TARGET_MINUTES, floorToStep(rawMinutes, 5));
  let km = Math.max(MIN_GOAL_KM, floorToStep((minutes / 60) * paceKmh, GOAL_STEP_KM));
  let finalMinutes = minutes;
  let cappedAtMax = false;
  if (km > MAX_GOAL_KM) {
    km = MAX_GOAL_KM;
    finalMinutes = Math.max(MIN_TARGET_MINUTES, floorToStep((MAX_GOAL_KM / paceKmh) * 60, 5));
    cappedAtMax = true;
  }
  return { km, minutes: finalMinutes, cappedAtMax };
}

// The pure, unit-tested formula. Takes already-resolved traits (no JSON
// lookups) so it's trivially testable against the brief's worked examples
// without needing real breed data.
export function walkGoalFromTraits({
  sizeClass,
  energy,
  brachycephalic = false,
  ageMonths,
  exerciseLevel,
  isDefault = false,
  date = new Date(),
}) {
  const size = BASE_MINUTES_BY_SIZE[sizeClass] ? sizeClass : 'medium';
  const energyLevel = ENERGY_FACTOR[energy] ? energy : 3;
  const level = normalizeExerciseLevel(exerciseLevel);
  const safeAgeMonths = Number.isFinite(ageMonths) && ageMonths >= 0 ? ageMonths : 24;
  const brachy = !!brachycephalic;
  const brachyFactor = brachy ? BRACHY_FACTOR : 1;

  const lifeStage = lifeStageFor(safeAgeMonths, size);
  const paceKmh = brachy ? Math.min(PACE_KMH_BY_SIZE[size], BRACHY_PACE_CAP) : PACE_KMH_BY_SIZE[size];

  // Step 1: time target.
  const rawAdultMinutes = BASE_MINUTES_BY_SIZE[size] * ENERGY_FACTOR[energyLevel] * EXERCISE_LEVEL_FACTOR[level];
  const [floorMinutes, ceilingMinutes] = FLOOR_CEILING_BY_ENERGY[energyLevel];
  const adultMinutes = clamp(rawAdultMinutes, floorMinutes, ceilingMinutes);
  // What the adult formula would give this same dog — puppies are capped at this.
  const adultTargetForSameDog = adultMinutes * AGE_FACTOR_ADULT * brachyFactor;

  let preRoundMinutes;
  if (lifeStage === 'puppy') {
    const dailyPuppyMinutes = puppyMinutesPerSession(safeAgeMonths) * 2 * brachyFactor;
    preRoundMinutes = Math.min(dailyPuppyMinutes, adultTargetForSameDog);
  } else {
    const ageFactor = lifeStage === 'senior' ? AGE_FACTOR_SENIOR : AGE_FACTOR_ADULT;
    preRoundMinutes = adultMinutes * ageFactor * brachyFactor;
  }

  // Steps 2 & 3: pace + distance, with the 5km cap applied.
  const { km, minutes, cappedAtMax } = minutesToGoal(preRoundMinutes, paceKmh);

  const sessionsPerDay = lifeStage === 'puppy' ? 2 : minutes >= 45 ? 2 : 1;
  const minutesPerSession = minutes / sessionsPerDay;
  const isUpperLimit = lifeStage === 'puppy' || brachy;

  const notes = [];
  if (lifeStage === 'puppy') {
    notes.push('Puppy joints are still developing — keep walks short and split across the day.');
  }
  if (lifeStage === 'senior') {
    notes.push('Senior dogs can tire faster — watch for stiffness and shorten the walk if needed.');
  }
  if (brachy) {
    notes.push('Flat-faced breeds overheat easily — avoid hot, humid walks and watch for heavy panting.');
  }
  if (cappedAtMax) {
    notes.push('Active breed: add play, fetch or training on top of the walk.');
  }
  if (isDefault) {
    notes.push("General suggestion based on your dog's weight and age.");
  }
  if (isSummer(date)) {
    notes.push("It's summer: walk early in the morning or in the evening, and shorten walks on hot days.");
  }

  return {
    km,
    minutes,
    paceKmh,
    lifeStage,
    minutesPerSession,
    sessionsPerDay,
    isUpperLimit,
    cappedAtMax,
    isDefault,
    notes,
  };
}

// Whether `date` is in the Australian summer (SUMMER_MONTHS), by the phone's calendar.
export function isSummer(date = new Date()) {
  return SUMMER_MONTHS.includes(date.getMonth() + 1);
}

// The app-facing entry point: resolves breed data, then runs the formula.
// `date` (default today) only decides whether the summer note is added.
export function suggestWalkGoal({ breedId, isBrachycephalic, ageMonths, weightKg, exerciseLevel, date } = {}) {
  const { sizeClass, energy, brachycephalic, isDefault } = resolveBreedTraits({
    breedId,
    weightKg,
    isBrachycephalic,
  });
  return walkGoalFromTraits({ sizeClass, energy, brachycephalic, ageMonths, exerciseLevel, isDefault, date });
}

// Slider bounds. The minimum is a floor of roughly 10 minutes of walking at
// this dog's own pace (derived from its size/brachycephalic details — a
// small or flat-faced dog walks slower, so 10 minutes covers less ground),
// never higher than the suggestion itself. The maximum is the app's overall
// 5km ceiling, except for puppies, who keep a tight band above their
// suggestion instead — that number is a safety maximum, not a range to
// explore freely.
export function goalRangeFromTraits({ sizeClass, energy, brachycephalic = false, ageMonths, exerciseLevel }) {
  const suggestion = walkGoalFromTraits({ sizeClass, energy, brachycephalic, ageMonths, exerciseLevel });

  const size = BASE_MINUTES_BY_SIZE[sizeClass] ? sizeClass : 'medium';
  const brachy = !!brachycephalic;
  const paceKmh = brachy ? Math.min(PACE_KMH_BY_SIZE[size], BRACHY_PACE_CAP) : PACE_KMH_BY_SIZE[size];

  const minGoal = minutesToGoal(MIN_TARGET_MINUTES, paceKmh);
  const min = Math.min(minGoal.km, suggestion.km);

  if (suggestion.lifeStage === 'puppy') {
    const max = Math.min(MAX_GOAL_KM, floorToStep(suggestion.km + GOAL_STEP_KM, GOAL_STEP_KM) + GOAL_STEP_KM);
    return { min, max, suggested: suggestion.km };
  }

  return { min, max: MAX_GOAL_KM, suggested: suggestion.km };
}

export function suggestWalkGoalRange({ breedId, isBrachycephalic, ageMonths, weightKg, exerciseLevel } = {}) {
  const { sizeClass, energy, brachycephalic } = resolveBreedTraits({ breedId, weightKg, isBrachycephalic });
  return goalRangeFromTraits({ sizeClass, energy, brachycephalic, ageMonths, exerciseLevel });
}
