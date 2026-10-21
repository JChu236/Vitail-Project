import { distanceMeters } from './walkMath';

// Rewards can only be claimed at the cafe: within this distance of it.
export const CLAIM_RADIUS_M = 150;
// Readings less precise than this can't tell whether you're at the cafe.
export const MAX_ACCURACY_M = 100;

// How far a location fix is from a cafe, and whether that's close enough to claim.
export function cafeProximity(cafe, fix) {
  const coords = fix?.coords;
  if (!coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) return null;
  const meters = distanceMeters(coords, cafe);
  const accuracy = Number.isFinite(coords.accuracy) ? coords.accuracy : Infinity;
  return { meters, near: meters <= CLAIM_RADIUS_M && accuracy <= MAX_ACCURACY_M, imprecise: accuracy > MAX_ACCURACY_M };
}

// "80 m", "450 m", "1.2 km", "12 km".
export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '';
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return meters < 10000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters / 1000)} km`;
}
