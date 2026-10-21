import { validCoordinate } from './walkMath';

export const PLACE_ENDPOINT = 'https://photon.komoot.io/reverse';

export function placeNameFromResult(data) {
  if (!data || !Array.isArray(data.features)) throw new Error('Invalid place response');
  for (const feature of data.features) {
    const p = feature?.properties;
    if (!p || typeof p !== 'object') continue;
    const clean = (value) => typeof value === 'string' ? value.trim() : '';
    const street = [clean(p.housenumber), clean(p.street)].filter(Boolean).join(' ');
    const parts = [clean(p.name), street, clean(p.district), clean(p.city), clean(p.state)];
    const named = [...new Set(parts.filter(Boolean))];
    if (named.length) return named.join(', ');
  }
  return null;
}

// On-demand only: no background/bulk requests or changes to the points ledger.
export function createPlaceResolver({ fetcher = (...args) => fetch(...args), timeoutMs = 6000 } = {}) {
  const cache = new Map();
  const pending = new Map();
  return async (location) => {
    if (!validCoordinate(location)) return { status: 'unknown', name: null };
    const key = `${location.latitude},${location.longitude}`;
    if (cache.has(key)) return cache.get(key);
    if (pending.has(key)) return pending.get(key);
    const request = (async () => {
      const controller = new AbortController();
      let timer;
      try {
        const url = `${PLACE_ENDPOINT}?lat=${encodeURIComponent(location.latitude)}&lon=${encodeURIComponent(location.longitude)}&radius=1&limit=1&lang=en`;
        const data = await Promise.race([
          Promise.resolve().then(() => fetcher(url, { signal: controller.signal, headers: { Accept: 'application/json' } }))
            .then((response) => { if (!response.ok) throw new Error('Place lookup failed'); return response.json(); }),
          new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error('Place lookup timed out')); }, timeoutMs); }),
        ]);
        const name = placeNameFromResult(data);
        const result = { status: name ? 'named' : 'unnamed', name };
        if (cache.size >= 100) cache.delete(cache.keys().next().value);
        cache.set(key, result);
        return result;
      } catch {
        // A network error is not proof that the place has no name.
        return { status: 'error', name: null };
      } finally { clearTimeout(timer); }
    })();
    pending.set(key, request);
    try { return await request; } finally { pending.delete(key); }
  };
}

export const resolveWalkPlace = createPlaceResolver();
