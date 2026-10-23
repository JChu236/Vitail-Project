import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getCurrentLocation } from '../services/currentLocation';

// Where the user is, refreshed every `everyMs` (20 seconds) while the screen is
// open, to show distances to places and check the user is at one.
// status: 'locating' | 'ok' | 'denied' | 'off' | 'unavailable'. `locate()` asks
// again straight away and resolves with the fix (or null).
// The last reading any screen got, so the next screen (e.g. a venue's page
// opened from the list) can show distances straight away while it checks again.
let lastFix = null;

export default function useCurrentFix(everyMs = 20000) {
  const [location, setLocation] = useState(() =>
    lastFix ? { status: 'ok', fix: lastFix } : { status: 'locating', fix: null },
  );

  const locate = useCallback(async () => {
    try {
      const fix = await getCurrentLocation();
      lastFix = fix;
      setLocation({ status: 'ok', fix });
      return fix;
    } catch (e) {
      setLocation((previous) => ({ status: e.code || 'unavailable', fix: previous.fix }));
      return null;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      locate();
      const timer = setInterval(locate, everyMs);
      return () => clearInterval(timer);
    }, [locate, everyMs]),
  );

  return { ...location, locate };
}

export function locationHelp(status) {
  if (status === 'denied') return 'Allow location access for Vitail so we can confirm you’re at the venue.';
  if (status === 'off') return 'Turn on location services so we can confirm you’re at the venue.';
  return 'We couldn’t find your location. Check location is on and try again.';
}
