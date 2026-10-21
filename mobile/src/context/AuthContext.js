import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { capitalizeFirst } from '../services/names';

const AuthContext = createContext(undefined);

const ERROR_MESSAGES = {
  'auth/email-already-in-use': 'An account with that email already exists.',
  'auth/invalid-email': 'That email address looks invalid.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/weak-password': 'Password should be at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error — check your connection and try again.',
};

function friendlyAuthError(err) {
  return ERROR_MESSAGES[err?.code] || 'Something went wrong. Please try again.';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setInitializing(false);
    });
    return unsubscribe;
  }, []);

  // Track the Firestore profile doc live, so finishing dog setup elsewhere
  // (e.g. DogSetupScreen) flips `needsDogSetup` here without a manual refetch.
  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    const unsubscribe = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        setProfile(snap.exists() ? snap.data() : null);
        setProfileLoading(false);
      },
      () => setProfileLoading(false),
    );
    return unsubscribe;
  }, [user]);

  const needsDogSetup = !!user && !profileLoading && !profile?.dogProfileComplete;

  // Emails a Firebase password-reset link. "No account with that email" is treated
  // as success, so the screen can't be used to find out who has an account.
  const resetPassword = async (email) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      if (err?.code === 'auth/user-not-found') return;
      throw new Error(friendlyAuthError(err));
    }
  };

  const signIn = async (email, password) => {
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const message = friendlyAuthError(err);
      setError(message);
      throw new Error(message);
    }
  };

  const signUp = async (email, password, name) => {
    setError(null);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name) {
        await updateProfile(credential.user, { displayName: capitalizeFirst(name) });
      }
      await setDoc(doc(db, 'users', credential.user.uid), {
        name: capitalizeFirst(name),
        email: credential.user.email,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      const message = friendlyAuthError(err);
      setError(message);
      throw new Error(message);
    }
  };

  const signOut = async () => {
    setError(null);
    try {
      await firebaseSignOut(auth);
    } catch (err) {
      const message = friendlyAuthError(err);
      setError(message);
      throw new Error(message);
    }
  };

  const value = useMemo(
    () => ({ user, initializing, error, signIn, signUp, signOut, resetPassword, profile, profileLoading, needsDogSetup }),
    [user, initializing, error, profile, profileLoading, needsDogSetup],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (ctx === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
