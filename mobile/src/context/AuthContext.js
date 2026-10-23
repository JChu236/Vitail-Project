import { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  deleteUser,
  updateProfile,
} from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { LEGAL_VERSION } from '../data/legal';
import { capitalizeFirst } from '../services/names';
import { useStableActions, useStableValue } from '../hooks/useStableValue';
import { localKeys, removeLocal } from '../services/deviceStorage';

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
  'auth/missing-password': 'Please enter your password.',
  'auth/requires-recent-login': 'For security, please log out and back in, then try again.',
};

// On the account screens the only credential asked for is the user's own password.
const PASSWORD_ERRORS = {
  ...ERROR_MESSAGES,
  'auth/invalid-credential': 'That password is incorrect.',
  'auth/wrong-password': 'That password is incorrect.',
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

  // Firebase asks for the password again before sensitive changes.
  const confirmPassword = async (password) => {
    const current = auth.currentUser;
    if (!current?.email) throw new Error('You need to be logged in to do this.');
    try {
      await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, password));
    } catch (err) {
      throw new Error(PASSWORD_ERRORS[err?.code] || 'Something went wrong. Please try again.');
    }
    return current;
  };

  const changePassword = async (currentPassword, newPassword) => {
    const current = await confirmPassword(currentPassword);
    try {
      await updatePassword(current, newPassword);
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  };

  // Permanently deletes the account and everything saved for it: walks, points, check-ins,
  // claims, profile and dog, in Firestore and on this phone. The Firestore rules
  // only allow this after the profile is marked `deleting` (see firestore.rules).
  const deleteAccount = async (password) => {
    const current = await confirmPassword(password);
    const uid = current.uid;
    try {
      const userDoc = doc(db, 'users', uid);
      await setDoc(userDoc, { deleting: true }, { merge: true });
      for (const kind of ['awards', 'claims', 'walks', 'checkins', 'visits']) {
        const snapshot = await getDocs(collection(db, 'users', uid, kind));
        // Claims and check-ins also free their reference codes (codes/{code}).
        if (kind === 'claims' || kind === 'checkins') {
          // A code left behind only reserves an unused code; it holds no personal data.
          await Promise.all(snapshot.docs.map((d) => deleteDoc(doc(db, 'codes', d.id)).catch(() => {})));
        }
        await Promise.all(snapshot.docs.map((d) => deleteDoc(d.ref)));
      }
      // The dog's microchip record, and its ID so another account can use it.
      const chip = await getDoc(doc(db, 'users', uid, 'verification', 'microchip'));
      if (chip.exists() && chip.data().number) {
        // If this fails the number stays reserved; the team can free it in the console.
        await deleteDoc(doc(db, 'microchips', chip.data().number)).catch(() => {});
      }
      await deleteDoc(doc(db, 'users', uid, 'verification', 'microchip'));
      for (const name of ['summary', 'wallet', 'points', 'claims']) {
        await deleteDoc(doc(db, 'users', uid, 'walkState', name));
      }
      await deleteDoc(userDoc);
      await deleteUser(current);
    } catch (err) {
      throw new Error(
        err?.code === 'auth/network-request-failed' || err?.code === 'unavailable'
          ? 'Network error — check your connection and try again.'
          : 'Your account could not be fully deleted. Please try again.',
      );
    }
    // Everything this account kept on the phone (walks, points, claims, photos, dog).
    const keys = await localKeys();
    await removeLocal(keys.filter((key) => key.endsWith(`:${uid}`)));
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
        // Which version of the Terms and Privacy Policy they agreed to on the sign-up screen.
        legalAcceptedVersion: LEGAL_VERSION,
        legalAcceptedAt: serverTimestamp(),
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

  // Same functions every render, and a new value only when something in it changes
  // (see hooks/useStableValue.js), so screens using the auth state don't redraw needlessly.
  const actions = useStableActions({
    signIn,
    signUp,
    signOut,
    resetPassword,
    changePassword,
    deleteAccount,
    verifyPassword: confirmPassword,
  });
  const value = useStableValue({ ...actions, user, initializing, error, profile, profileLoading, needsDogSetup });

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (ctx === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
