import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';

const DogProfileContext = createContext(null);

const DEFAULT_DOG = {
  name: 'Milo',
  breed: 'Border Collie',
  ageYears: 3,
  weightKg: 18.5,
  size: 'Medium',
};

// The dog's name/breed/etc. sync to Firestore for signed-in accounts (see
// saveDog) and fall back to on-device storage for guests. The photo always
// stays on-device (no Firebase Storage yet). Either way, this is the single
// source of truth both the Home screen avatar/greeting and the Dog Profile
// screen read from, so edits in one place show up in the other immediately.
export function DogProfileProvider({ children, user }) {
  const [dog, setDog] = useState(DEFAULT_DOG);
  const [photoUri, setPhotoUriState] = useState(null);
  const [loading, setLoading] = useState(true);
  const storageId = user?.uid || 'guest';
  const dogKey = `vitail:dogProfile:v1:${storageId}`;
  const photoKey = `vitail:dogPhoto:v1:${storageId}`;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    AsyncStorage.getItem(photoKey).then((value) => {
      if (!cancelled) setPhotoUriState(value || null);
    });

    async function loadDog() {
      if (!user) {
        const raw = await AsyncStorage.getItem(dogKey);
        if (!cancelled) setDog(raw ? { ...DEFAULT_DOG, ...JSON.parse(raw) } : DEFAULT_DOG);
        return;
      }
      const snap = await getDoc(doc(db, 'users', user.uid));
      const saved = snap.exists() ? snap.data().dog : null;
      if (!cancelled) setDog(saved ? { ...DEFAULT_DOG, ...saved } : DEFAULT_DOG);
    }

    loadDog()
      .catch(() => {
        if (!cancelled) setDog(DEFAULT_DOG);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, dogKey, photoKey]);

  // extraFields: additional top-level fields to merge in the same Firestore
  // write (e.g. { dogProfileComplete: true } from onboarding). Ignored for guests.
  async function saveDog(next, extraFields) {
    setDog(next);
    if (user) {
      await setDoc(doc(db, 'users', user.uid), { dog: next, ...(extraFields || {}) }, { merge: true });
    } else {
      await AsyncStorage.setItem(dogKey, JSON.stringify(next));
    }
  }

  function setPhotoUri(uri) {
    setPhotoUriState(uri);
    if (uri) {
      AsyncStorage.setItem(photoKey, uri).catch(() => {});
    } else {
      AsyncStorage.removeItem(photoKey).catch(() => {});
    }
  }

  return (
    <DogProfileContext.Provider value={{ dog, saveDog, photoUri, setPhotoUri, loading }}>
      {children}
    </DogProfileContext.Provider>
  );
}

export function useDogProfile() {
  const ctx = useContext(DogProfileContext);
  if (!ctx) {
    throw new Error('useDogProfile must be used within a DogProfileProvider');
  }
  return ctx;
}
