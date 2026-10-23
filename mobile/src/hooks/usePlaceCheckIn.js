import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useWalk } from '../context/WalkContext';
import { usePlaceVisits } from '../context/PlaceVisitsContext';
import { placeOpenStatus } from '../services/cafes';
import { checkInState } from '../services/places';
import { dayKey } from '../services/walkMath';

export function checkInLocationHelp(status) {
  if (status === 'denied') return 'Allow location access for Vitail to check in at places near you.';
  if (status === 'off') return 'Turn on location services to check in at places near you.';
  return 'We couldn’t find your location. Check location is on and try again.';
}

// Check-ins at dog parks, restaurants and cafes, for the Check in list and each
// place's page. `location` is from useCurrentFix. Returns:
//  stateFor(place)  where its check-in is up to (see checkInState), ticking every second
//  checkIn(place)   checks in (+12) if the user has stayed long enough
//  checking         the place being checked in at, or null
//  message          { placeId, ok, text } after a check-in attempt
//  checkedInToday   the ID of the place checked in at today, or null
export default function usePlaceCheckIn(location) {
  const { pointRecords, claimVenueCheckIn } = useWalk();
  const { visits, report } = usePlaceVisits();
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState(null);
  const [checking, setChecking] = useState(null);

  // The screen's own readings count towards the timers too.
  useEffect(() => {
    if (location.fix) report(location.fix);
  }, [location.fix, report]);
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 1000);
      return () => clearInterval(timer);
    }, []),
  );

  // One check-in a day: the place checked in at today, if any.
  const today = dayKey(now);
  const checkedInToday = pointRecords.find((r) => r.type === 'venue_checkin' && r.date === today)?.venueId || null;

  const stateFor = (place) =>
    checkInState(place, {
      fix: location.fix,
      visit: visits[place.id],
      open: placeOpenStatus(place, new Date(now)).open,
      checkedInToday,
      now,
    });

  async function checkIn(place) {
    if (checking) return;
    setChecking(place.id);
    setMessage(null);
    // The screen's reading if it's recent (it refreshes every few seconds), otherwise a new one.
    const recent = location.fix && Math.abs(Date.now() - location.fix.timestamp) <= 15000 ? location.fix : null;
    const fix = recent || (await location.locate());
    // If the server doesn't accept it (e.g. it never got the arrival time), the
    // points are taken back off, so say so rather than leave "+12" showing.
    const rejected = () =>
      setMessage({
        placeId: place.id,
        ok: false,
        text: 'This check-in couldn’t be confirmed, so no points were added. Stay connected to the internet while you’re at the place, then try again.',
      });
    const result = fix
      ? claimVenueCheckIn(place, fix, visits[place.id], placeOpenStatus(place).open, rejected)
      : { awarded: 0, reason: checkInLocationHelp(location.status) };
    setChecking(null);
    setMessage(
      result.awarded
        ? { placeId: place.id, ok: true, text: `Checked in at ${place.name}. +${result.awarded} pts` }
        : {
            placeId: place.id,
            ok: false,
            text: result.reason === 'Daily check-in cap reached' ? "You've already checked in today." : result.reason,
          },
    );
  }

  return { now, stateFor, checkIn, checking, message, checkedInToday };
}
