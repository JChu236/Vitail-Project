import createSharedCollection from './sharedCollection';
import { normalizeCafe } from '../services/cafes';
import bundled from '../data/cafes.json';

// The partner cafes (Firestore `cafes`), the same for every account and guests.
// Returns { cafes, ready, source }.
const useCafeCollection = createSharedCollection({
  name: 'cafes', cacheKey: 'vitail:cafes:v1', normalize: normalizeCafe, bundled: bundled.cafes,
});

export default function useCafes() {
  const { items, ...rest } = useCafeCollection();
  return { cafes: items, ...rest };
}
