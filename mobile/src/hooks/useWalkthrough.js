import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import { WALKTHROUGH_VERSION } from '../services/walkthrough';

// Whether the app tour has been seen: on the account (users/{uid}.walkthroughSeen,
// so it doesn't show again on another phone) and on this phone (for guests, and
// so it doesn't flash up again before the account update arrives).
const localKey = (user) => `vitail:walkthrough:v${WALKTHROUGH_VERSION}:${user?.uid || 'guest'}`;

export async function markWalkthroughSeen(user) {
  await AsyncStorage.setItem(localKey(user), '1').catch(() => {});
  if (user) {
    await setDoc(doc(db, 'users', user.uid), { walkthroughSeen: WALKTHROUGH_VERSION }, { merge: true }).catch(() => {});
  }
}

// true once we know the tour should show, false if it's been seen, null while checking.
export default function useWalkthroughDue() {
  const { user, profile } = useAuth();
  const [seenHere, setSeenHere] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setSeenHere(null);
    AsyncStorage.getItem(localKey(user))
      .then((value) => { if (!cancelled) setSeenHere(value === '1'); })
      .catch(() => { if (!cancelled) setSeenHere(false); });
    return () => { cancelled = true; };
  }, [user?.uid]);
  if (seenHere === null) return null;
  const seenOnAccount = !!user && Number(profile?.walkthroughSeen) >= WALKTHROUGH_VERSION;
  return !seenHere && !seenOnAccount;
}
