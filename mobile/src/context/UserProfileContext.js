import { createContext, useContext } from 'react';
import { updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from './AuthContext';
import { capitalizeFirst } from '../services/names';
import { useStableActions, useStableValue } from '../hooks/useStableValue';
import useStoredPhoto from '../hooks/useStoredPhoto';

const UserProfileContext = createContext(null);

export const MAX_NAME_LENGTH = 40;

// The owner's own name and photo (the dog's live in DogProfileContext).
// The name is kept in Firebase Auth and the users/{uid} doc; the photo stays
// on-device, like the dog's (no Firebase Storage yet).
export function UserProfileProvider({ children, user }) {
  const { profile } = useAuth();
  const [photoUri, setPhotoUri] = useStoredPhoto(`vitail:userPhoto:v1:${user.uid}`);

  // The Firestore profile doc is tracked live by AuthContext, so a saved name
  // shows up everywhere as soon as the write lands.
  const name = capitalizeFirst(profile?.name || user.displayName || '');

  async function saveName(next) {
    const trimmed = capitalizeFirst(next).slice(0, MAX_NAME_LENGTH);
    await updateProfile(user, { displayName: trimmed });
    await setDoc(doc(db, 'users', user.uid), { name: trimmed }, { merge: true });
  }

  const actions = useStableActions({ saveName, setPhotoUri });
  const value = useStableValue({ ...actions, name, photoUri, email: user.email || null });
  return <UserProfileContext.Provider value={value}>{children}</UserProfileContext.Provider>;
}

export function useUserProfile() {
  const ctx = useContext(UserProfileContext);
  if (!ctx) {
    throw new Error('useUserProfile must be used within a UserProfileProvider');
  }
  return ctx;
}
