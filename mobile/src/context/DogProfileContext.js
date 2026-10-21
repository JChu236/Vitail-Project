import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db } from '../services/firebase';
import { capitalizeFirst } from '../services/names';
import { ageInMonths } from '../services/dogAge';
import { normalizeMicrochip, validMicrochip } from '../services/microchip';

const DogProfileContext = createContext(null);

const DEFAULT_DOG = {
  name: 'Milo',
  breedId: null,
  breedName: 'Mixed breed',
  customBreedName: '',
  isBrachycephalic: null,
  // birthday (YYYY-MM-DD) is what the owner enters; ageMonths is worked out from
  // it (see withAge). Older profiles only have ageMonths until a birthday is set.
  birthday: null,
  ageMonths: 36,
  weightKg: 18.5,
  exerciseLevel: 'moderate',
};

// Backfills fields the old schema didn't have, without writing anything back
// automatically — same "merge over DEFAULT_DOG" spirit the loader already used.
function migrateDog(saved) {
  if (!saved) return DEFAULT_DOG;
  const next = { ...DEFAULT_DOG, ...saved };
  if (next.ageMonths == null && Number.isFinite(saved.ageYears)) {
    next.ageMonths = saved.ageYears * 12;
  }
  // Legacy free-text `breed` had no breeds.json id to match. Surface it as a
  // display-only breedName so it isn't silently lost; breedId stays null,
  // which resolveBreedTraits/suggestWalkGoal already treat like 'other'.
  if (!saved.breedId && !saved.breedName && saved.breed) {
    next.breedName = saved.breed;
  }
  next.name = capitalizeFirst(next.name) || DEFAULT_DOG.name;
  return next;
}

// Keeps the age current: whole months since the birthday, rounded down.
function withAge(dog) {
  const months = ageInMonths(dog.birthday);
  return months === null ? dog : { ...dog, ageMonths: months };
}

// The dog's name/breed/etc. sync to Firestore for signed-in accounts (see
// saveDog) and fall back to on-device storage for guests. The photo always
// stays on-device (no Firebase Storage yet). Either way, this is the single
// source of truth both the Home screen avatar/greeting and the Dog Profile
// screen read from, so edits in one place show up in the other immediately.
export function DogProfileProvider({ children, user }) {
  const [dog, setDog] = useState(DEFAULT_DOG);
  const [photoUri, setPhotoUriState] = useState(null);
  const [loading, setLoading] = useState(true);
  // Signed-in accounts: users/{uid}/verification/microchip, confirmed by the team.
  const [chipRecord, setChipRecord] = useState(null);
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
        if (!cancelled) setDog(migrateDog(raw ? JSON.parse(raw) : null));
        return;
      }
      const snap = await getDoc(doc(db, 'users', user.uid));
      const saved = snap.exists() ? snap.data().dog : null;
      if (!cancelled) setDog(migrateDog(saved));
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

  useEffect(() => {
    setChipRecord(null);
    if (!user) return undefined;
    return onSnapshot(doc(db, 'users', user.uid, 'verification', 'microchip'), (snap) => {
      const data = snap.exists() ? snap.data() : null;
      setChipRecord(data
        ? { number: data.number || '', status: data.status || 'pending', reviewNote: data.reviewNote || '' }
        : { number: '', status: 'none' });
    }, () => setChipRecord({ number: '', status: 'none', error: true }));
  }, [user]);

  // The dog's microchip and where it's up to: 'none', 'pending', 'verified',
  // 'rejected' (signed in) or 'guest' (saved on this phone, can't be checked).
  const microchip = user
    ? (chipRecord || { number: '', status: 'loading' })
    : { number: dog.microchip || '', status: dog.microchip ? 'guest' : 'none' };

  // Sends the microchip ID for the team to confirm. Until it's confirmed it
  // can be changed (a new form); once confirmed it's locked.
  async function submitMicrochip(value) {
    const number = normalizeMicrochip(value);
    if (!validMicrochip(value)) throw new Error('A microchip ID is 15 digits.');
    if (!user) {
      await saveDog({ ...dog, microchip: number });
      return;
    }
    const current = chipRecord || { number: '', status: 'none' };
    if (current.status === 'verified') throw new Error("Your dog's microchip is confirmed and can't be changed.");
    if (current.number === number && current.status === 'pending') return;
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', user.uid, 'verification', 'microchip'), { number, status: 'pending', submittedAt: serverTimestamp() });
    if (current.number !== number) batch.set(doc(db, 'microchips', number), { uid: user.uid, createdAt: serverTimestamp() });
    if (current.number && current.number !== number) batch.delete(doc(db, 'microchips', current.number));
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000));
    try {
      await Promise.race([batch.commit(), timeout]);
    } catch (err) {
      throw new Error(err?.message === 'timeout' || err?.code === 'unavailable'
        ? 'You need to be online to send the microchip ID. Check your connection and try again.'
        : 'That microchip ID is already registered to another account. Check the ID and try again.');
    }
  }

  // Removes a pending (or rejected) microchip ID before it's confirmed, freeing
  // the ID. A confirmed one can't be removed.
  async function removeMicrochip() {
    if (!user) {
      await saveDog({ ...dog, microchip: '' });
      return;
    }
    const current = chipRecord || { number: '', status: 'none' };
    if (current.status === 'verified') throw new Error("Your dog's microchip is confirmed and can't be changed.");
    if (!current.number) return;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', user.uid, 'verification', 'microchip'));
    batch.delete(doc(db, 'microchips', current.number));
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000));
    try {
      await Promise.race([batch.commit(), timeout]);
    } catch (err) {
      throw new Error(err?.message === 'timeout' || err?.code === 'unavailable'
        ? 'You need to be online to remove the microchip ID. Check your connection and try again.'
        : 'The microchip ID could not be removed. Please try again.');
    }
  }

  // extraFields: additional top-level fields to merge in the same Firestore
  // write (e.g. { dogProfileComplete: true } from onboarding). Ignored for guests.
  async function saveDog(dogDetails, extraFields) {
    const next = withAge({ ...dogDetails, name: capitalizeFirst(dogDetails.name) });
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
    <DogProfileContext.Provider value={{ dog: withAge(dog), saveDog, photoUri, setPhotoUri, loading, microchip, submitMicrochip, removeMicrochip }}>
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
