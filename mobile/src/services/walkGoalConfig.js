// Config for the suggested daily walk goal calculation. Pure data, no logic —
// see walkGoal.js for the formula that consumes these.

export const BASE_MINUTES_BY_SIZE = { small: 50, medium: 55, large: 60 };

export const ENERGY_FACTOR = { 1: 0.6, 2: 0.8, 3: 1.0, 4: 1.25, 5: 1.5 };

export const EXERCISE_LEVEL_FACTOR = { low: 0.85, moderate: 1.0, high: 1.15 };

// [floor, ceiling] minutes/day, applied to adultMinutes before age/brachy factors.
export const FLOOR_CEILING_BY_ENERGY = {
  1: [20, 30],
  2: [30, 45],
  3: [45, 60],
  4: [60, 90],
  5: [90, 120],
};

export const AGE_FACTOR_ADULT = 1.0;
export const AGE_FACTOR_SENIOR = 0.7;

// Months, not years — ageMonths >= this value means senior.
export const SENIOR_START_MONTHS_BY_SIZE = { small: 120, medium: 96, large: 84 };

export const BRACHY_FACTOR = 0.7;
export const BRACHY_PACE_CAP = 3.0;

export const PACE_KMH_BY_SIZE = { small: 3.0, medium: 4.0, large: 5.0 };

export const MAX_GOAL_KM = 5;
export const MIN_GOAL_KM = 0.5;
export const MIN_TARGET_MINUTES = 10;

// breeds.json's 5 size strings collapse to the 3 classes the formula uses.
export const BREED_SIZE_TO_CLASS = {
  toy: 'small',
  small: 'small',
  medium: 'medium',
  large: 'large',
  giant: 'large',
};

// Only used to derive a size class for breedId 'other' (or an unresolvable
// breedId) from the owner-entered weight. Named breeds use their breeds.json
// `size` field via BREED_SIZE_TO_CLASS instead, regardless of weight.
export const SIZE_WEIGHT_CUTOFFS_KG = { SMALL_MAX_KG: 10, MEDIUM_MAX_KG: 25 };

export const GOAL_STEP_KM = 0.5;

// Australian summer (December to February), by the phone's month (1-12). In these
// months the suggestion adds advice about heat; the suggested distance stays the same.
export const SUMMER_MONTHS = [12, 1, 2];
