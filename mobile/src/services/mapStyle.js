// The map style for every platform: OpenFreeMap's "Liberty" style, built from
// OpenStreetMap data. Free, with no key, account or usage limits.
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const FOLLOW_ZOOM = 17;
// Shown until the first location arrives.
export const DEFAULT_CENTER = { latitude: -37.8136, longitude: 144.9631 };
export const lngLat = (point) => [point.longitude, point.latitude];
// The walk's route as a line. During a walk it runs on to the current position,
// so the line always ends under the blue dot.
export function routeFeature(path, current = null) {
  const points = [...(path || [])];
  const last = points[points.length - 1];
  if (current && (!last || last.latitude !== current.latitude || last.longitude !== current.longitude))
    points.push(current);
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points.map(lngLat) } };
}
