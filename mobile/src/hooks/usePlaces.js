import { useMemo } from 'react';
import createSharedCollection from './sharedCollection';
import useCafes from './useCafes';
import { checkInPlaces, normalizePlace } from '../services/places';
import bundled from '../data/places.json';

// Everything to check in at: dog parks from Firestore `places`, plus every
// partner cafe and restaurant from `cafes` (one list, so names, hours and
// locations always match the Rewards page). The same for every account and
// guests. Returns { places, ready, source }.
const usePlaceCollection = createSharedCollection({
  name: 'places', cacheKey: 'vitail:places:v1', normalize: normalizePlace, bundled: bundled.places,
});

export default function usePlaces() {
  const { items, ...rest } = usePlaceCollection();
  const { cafes } = useCafes();
  const places = useMemo(() => checkInPlaces(items, cafes), [items, cafes]);
  return { places, ...rest };
}
