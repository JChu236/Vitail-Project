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
// The name is kept in Firebase Auth and the users/{uid} doc; the photo stays
// on-device, like the dog's (no Firebase Storage yet).
export function UserProfileProvider({ children, user }) {
  const { profile } = useAuth();
  const [photoUri, setPhotoUriState] = useState(null);
  const photoKey = `vitail:userPhoto:v1:${user.uid}`;

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(photoKey).then((value) => {
      if (!cancelled) setPhotoUriState(value || null);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [photoKey]);

  // The Firestore profile doc is tracked live by AuthContext, so a saved name
  // shows up everywhere as soon as the write lands.
  const name = capitalizeFirst(profile?.name || user.displayName || '');

  async function saveName(next) {
    const trimmed = capitalizeFirst(next).slice(0, MAX_NAME_LENGTH);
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
    <UserProfileContext.Provider value={{ name, saveName, photoUri, setPhotoUri, email: user.email || null }}>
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
