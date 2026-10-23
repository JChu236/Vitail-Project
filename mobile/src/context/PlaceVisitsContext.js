import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from './AuthContext';
import { useWalk, useWalkLive } from './WalkContext';
import usePlaces from '../hooks/usePlaces';
import { geofence, updateVisits } from '../services/places';
import { dayKey } from '../services/walkMath';
import {
  setCheckinFixListener,
  startBackgroundCheckins,
  stopBackgroundCheckins,
} from '../services/placeCheckinTracker';

// Check-in timers: when the user arrived at each place they're at,
// { placeId: { arrivedAt, lastSeen } }. They start by themselves as soon as a
// location reading lands inside a place's area, on any screen:
//  - while Vitail is open, from a location watch (only if location access is
//    already allowed; this never asks for it);
//  - while it's in the background (not swiped away), from a low-power background
//    watch, if location "Allow all the time" is on (services/placeCheckinTracker.js).
//    Android only lets it start while the app is open, so it starts as soon as
//    it's useful (a timer running, or within NEAR_M of a place, and no check-in
//    yet today) and then carries on when the user switches away;
//  - during a walk, from the walk's own readings (including in the background);
//  - from the Check in page's readings.
// Kept on the phone so a timer carries on across screens and restarts.
//
// Signed-in accounts also record each arrival in users/{uid}/visits/{placeId}
// with the server's time, which firestore.rules uses to check the check-in came
// after the place's minimum stay, whatever the phone's clock says.

const PlaceVisitsContext = createContext(null);
const WATCH = { accuracy: Location.Accuracy.High, timeInterval: 15000, distanceInterval: 10 };
// Close enough to a place that the background watch is worth running.
const NEAR_M = 500;

export function PlaceVisitsProvider({ children }) {
  const { user } = useAuth();
  const { pointRecords } = useWalk();
  const { position } = useWalkLive();
  const { places } = usePlaces();
  const key = `vitail:place-visits:v1:${user.uid}`;
  const [visits, setVisits] = useState({});
  const visitsRef = useRef({});
  const loaded = useRef(false);
  const placesRef = useRef(places);
  placesRef.current = places;
  const userRef = useRef(user);
  userRef.current = user;
  // Within NEAR_M of a place (from the latest reading).
  const [near, setNear] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loaded.current = false;
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (cancelled) return;
        visitsRef.current = raw ? JSON.parse(raw) : {};
        setVisits(visitsRef.current);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) loaded.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  // Any location reading from anywhere in the app.
  const report = useCallback(
    (fix) => {
      if (!loaded.current || !fix?.coords || !placesRef.current.length) return;
      setNear(
        placesRef.current.some((place) => {
          const fence = geofence(place, fix);
          return fence && fence.meters <= place.radius + NEAR_M;
        }),
      );
      const { visits: next, arrived } = updateVisits(visitsRef.current, placesRef.current, fix);
      if (JSON.stringify(next) === JSON.stringify(visitsRef.current)) return;
      visitsRef.current = next;
      setVisits(next);
      AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
      const signedIn = userRef.current;
      if (signedIn) {
        for (const placeId of arrived) {
          // Offline, this waits and sends when back online. If the server refuses it,
          // the check-in there is refused too, and the Check in page says so.
          setDoc(doc(db, 'users', signedIn.uid, 'visits', placeId), { startedAt: serverTimestamp() }).catch(() => {});
        }
      }
    },
    [key],
  );

  // While Vitail is open: watch the location, if it's already allowed.
  useEffect(() => {
    let subscription = null;
    let cancelled = false;
    async function start() {
      if (subscription) return;
      try {
        if (Platform.OS === 'web') {
          if (!globalThis.isSecureContext || !navigator.geolocation) return;
          const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
          if (cancelled || permission?.state !== 'granted') return;
          const id = navigator.geolocation.watchPosition(report, () => {}, {
            enableHighAccuracy: true,
            maximumAge: 10000,
          });
          subscription = { remove: () => navigator.geolocation.clearWatch(id) };
          return;
        }
        if (!(await Location.getForegroundPermissionsAsync()).granted || cancelled) return;
        const watcher = await Location.watchPositionAsync(WATCH, report);
        if (cancelled) watcher.remove();
        else subscription = watcher;
      } catch {
        // No location: timers start from the walk or the Check in page instead.
      }
    }
    function stop() {
      subscription?.remove();
      subscription = null;
    }
    start();
    setCheckinFixListener(report);
    const appState = AppState.addEventListener('change', (state) => (state === 'active' ? start() : stop()));
    return () => {
      cancelled = true;
      appState.remove();
      stop();
      setCheckinFixListener(null);
    };
  }, [report]);

  // The background watch: on while a timer is running or a place is near and
  // there's no check-in yet today; started while the app is open (Android
  // doesn't allow starting it from the background), off otherwise.
  const checkedInToday = pointRecords.some((r) => r.type === 'venue_checkin' && r.date === dayKey());
  const wantBackground = !checkedInToday && (near || Object.keys(visits).length > 0);
  useEffect(() => {
    if (!wantBackground) {
      stopBackgroundCheckins();
      return undefined;
    }
    if (AppState.currentState === 'active') startBackgroundCheckins();
    // Back in the app (e.g. after the 2-hour limit stopped it): start it again.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') startBackgroundCheckins();
    });
    return () => appState.remove();
  }, [wantBackground]);
  useEffect(
    () => () => {
      stopBackgroundCheckins();
    },
    [],
  );

  // During a walk: the walk's readings (these keep coming in the background).
  // Re-run on new coordinates, not on every new position object.
  const latitude = position?.latitude;
  const longitude = position?.longitude;
  const accuracy = position?.accuracy;
  useEffect(() => {
    if (latitude != null) report({ coords: { latitude, longitude, accuracy }, timestamp: Date.now() });
  }, [latitude, longitude, accuracy, report]);

  const value = useMemo(() => ({ visits, report }), [visits, report]);
  return <PlaceVisitsContext.Provider value={value}>{children}</PlaceVisitsContext.Provider>;
}

export function usePlaceVisits() {
  const value = useContext(PlaceVisitsContext);
  if (!value) throw new Error('usePlaceVisits must be used within PlaceVisitsProvider');
  return value;
}
