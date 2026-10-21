import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from './AuthContext';
import { capitalizeFirst } from '../services/names';

const UserProfileContext = createContext(null);

export const MAX_NAME_LENGTH = 40;

// The owner's own name and photo (the dog's live in DogProfileContext).
// Signed-in accounts keep their name in Firebase Auth + the users/{uid} doc;
// guests keep it on-device. The photo always stays on-device, like the dog's
// (no Firebase Storage yet).
export function UserProfileProvider({ children, user }) {
  const { profile } = useAuth();
  const [guestName, setGuestName] = useState('');
  const [photoUri, setPhotoUriState] = useState(null);
  const storageId = user?.uid || 'guest';
  const guestNameKey = 'vitail:userName:v1:guest';
  const photoKey = `vitail:userPhoto:v1:${storageId}`;

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(photoKey).then((value) => {
      if (!cancelled) setPhotoUriState(value || null);
    }).catch(() => {});
    if (!user) {
      AsyncStorage.getItem(guestNameKey).then((value) => {
        if (!cancelled) setGuestName(value || '');
      }).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [user, photoKey]);

  // The Firestore profile doc is tracked live by AuthContext, so a saved name
  // shows up everywhere as soon as the write lands.
  const name = capitalizeFirst(user ? (profile?.name || user.displayName || '') : guestName);

  async function saveName(next) {
    const trimmed = capitalizeFirst(next).slice(0, MAX_NAME_LENGTH);
    if (!user) {
      setGuestName(trimmed);
      await AsyncStorage.setItem(guestNameKey, trimmed);
      return;
    }
    await updateProfile(user, { displayName: trimmed });
    await setDoc(doc(db, 'users', user.uid), { name: trimmed }, { merge: true });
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
    <UserProfileContext.Provider value={{ name, saveName, photoUri, setPhotoUri, email: user?.email || null }}>
      {children}
    </UserProfileContext.Provider>
  );
}

export function useUserProfile() {
  const ctx = useContext(UserProfileContext);
  if (!ctx) {
    throw new Error('useUserProfile must be used within a UserProfileProvider');
  }
  return ctx;
}
