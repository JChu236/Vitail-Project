import { useEffect, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import { WALKTHROUGH_VERSION } from '../services/walkthrough';
import { readLocal, saveLocal } from '../services/deviceStorage';

// Whether the app tour has been seen: on the account (users/{uid}.walkthroughSeen,
// so it doesn't show again on another phone) and on this phone (so it doesn't
// flash up again before the account update arrives).
const localKey = (user) => `vitail:walkthrough:v${WALKTHROUGH_VERSION}:${user?.uid}`;

export async function markWalkthroughSeen(user) {
  await saveLocal(localKey(user), '1');
  // If this doesn't reach the account, the tour just shows once more on another phone.
  await setDoc(doc(db, 'users', user.uid), { walkthroughSeen: WALKTHROUGH_VERSION }, { merge: true }).catch(() => {});
}

// true once we know the tour should show, false if it's been seen, null while checking.
export default function useWalkthroughDue() {
  const { user, profile } = useAuth();
  const [seenHere, setSeenHere] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setSeenHere(null);
    readLocal(localKey(user)).then((value) => {
      if (!cancelled) setSeenHere(value === '1');
    });
    return () => {
      cancelled = true;
    };
  }, [user]);
  if (seenHere === null) return null;
  const seenOnAccount = Number(profile?.walkthroughSeen) >= WALKTHROUGH_VERSION;
  return !seenHere && !seenOnAccount;
}
