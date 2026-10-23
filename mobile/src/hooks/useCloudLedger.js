import { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  increment,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import { CODE_TAKEN } from '../services/referenceCodes';

// Signed-in accounts keep each award (users/{uid}/awards) and each reward claim
// (users/{uid}/claims) as its own Firestore record, written together with the
// running totals in users/{uid}/walkState/wallet so the security rules in
// firebase/firestore.rules can check every change on the server.
//
// Returns { ready, items, itemsRef, update, add, submit, error, syncStatus, syncNow }.
// `kind` is 'awards', 'claims', 'walks' or 'checkins'; `sort` orders the list the way the app expects.

const CLAIM_TIMEOUT_MS = 15000;
const tzOffsetMin = () => -new Date().getTimezoneOffset();
// Every claim and check-in code is also registered in codes/{code}, so it's
// unique across all users (see firebase/firestore.rules).
const codeDoc = (code) => doc(db, 'codes', code);
const codeTaken = () => Object.assign(new Error('That reference code is already in use.'), { code: CODE_TAKEN });

// Waits for a write the server must confirm, giving up after CLAIM_TIMEOUT_MS.
async function confirmed(write, offlineMessage, failedMessage) {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), CLAIM_TIMEOUT_MS));
  try {
    await Promise.race([write, timeout]);
  } catch (err) {
    if (err?.code === CODE_TAKEN) throw err;
    throw new Error(err?.message === 'timeout' || err?.code === 'unavailable' ? offlineMessage : failedMessage);
  }
}

function fromAwardDoc(snapshot) {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  return {
    id: snapshot.id,
    type: data.type,
    points: data.points,
    date: data.date,
    at: data.at?.toMillis?.() ?? Date.now(),
    ...(data.checkinId ? { checkinId: data.checkinId } : {}),
    ...(data.cycleId ? { cycleId: data.cycleId } : {}),
    ...(data.venueId ? { venueId: data.venueId } : {}),
  };
}

// Vet check / council registration requests. `status` is changed by the team in
// the Firebase console ('approved' or 'rejected'), optionally with a `reviewNote`
// and `reviewedAt` (a timestamp: when it was reviewed, shown in History).
function fromCheckinDoc(snapshot) {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  return {
    id: snapshot.id,
    code: data.code || snapshot.id,
    type: data.type,
    reference: data.reference,
    status: data.status || 'pending',
    submittedAt: data.submittedAt?.toMillis?.() ?? Date.now(),
    ...(typeof data.reviewNote === 'string' && data.reviewNote ? { reviewNote: data.reviewNote } : {}),
    ...(data.reviewedAt?.toMillis ? { reviewedAt: data.reviewedAt.toMillis() } : {}),
  };
}

function fromWalkDoc(snapshot) {
  return { id: snapshot.id, ...snapshot.data() };
}

function fromClaimDoc(snapshot) {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  const iso = (value) => (value?.toDate ? value.toDate().toISOString() : (value ?? null));
  return {
    ...data,
    createdAt: iso(data.createdAt) || new Date().toISOString(),
    collectedAt: iso(data.collectedAt),
    ...(data.cancelledAt ? { cancelledAt: iso(data.cancelledAt) } : {}),
  };
}

export default function useCloudLedger({ storageId, kind, enabled, sort }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [syncStatus, setSyncStatus] = useState('pending');
  const itemsRef = useRef([]);
  const sortRef = useRef(sort);
  sortRef.current = sort;

  const wallet = () => doc(db, 'users', storageId, 'walkState', 'wallet');
  const itemDoc = (id) => doc(db, 'users', storageId, kind, id);

  useEffect(() => {
    if (!enabled) return undefined;
    return onSnapshot(
      collection(db, 'users', storageId, kind),
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromDoc = { awards: fromAwardDoc, claims: fromClaimDoc, walks: fromWalkDoc, checkins: fromCheckinDoc }[
          kind
        ];
        const list = sortRef.current(snapshot.docs.map(fromDoc));
        itemsRef.current = list;
        setItems(list);
        setReady(true);
        setSyncStatus((s) => (snapshot.metadata.hasPendingWrites ? 'pending' : s === 'error' ? s : 'synced'));
      },
      () => {
        setError(
          {
            claims: 'Could not load your reward claims.',
            walks: 'Could not load your walk history.',
            checkins: 'Could not load your check-ins.',
          }[kind] || 'Could not load your points.',
        );
        setSyncStatus('error');
      },
    );
  }, [enabled, storageId, kind]);

  // An award and the matching wallet increase, in one write. Works offline: Firestore
  // sends it when back online, and the rules still check it then.
  function saveAward(record) {
    const batch = writeBatch(db);
    batch.set(itemDoc(record.id), {
      type: record.type,
      points: record.points,
      date: record.date,
      at: serverTimestamp(),
      tzOffsetMin: tzOffsetMin(),
      // Vet check / council points: the approved check-in they're for (the rules check it).
      ...(record.checkinId ? { checkinId: record.checkinId } : {}),
      ...(record.cycleId ? { cycleId: record.cycleId } : {}),
      // Place check-ins: which place (the rules check the visit there).
      ...(record.venueId ? { venueId: record.venueId } : {}),
    });
    batch.set(wallet(), { awarded: increment(record.points), lastAward: record.id }, { merge: true });
    return batch.commit();
  }

  // One record per finished walk, for History. Points still come from the day's
  // total distance, so the rules only check the walk's shape and timing.
  function saveWalk(walk) {
    const { id, ...fields } = walk;
    const batch = writeBatch(db);
    batch.set(itemDoc(id), { ...fields, tzOffsetMin: tzOffsetMin() });
    return batch.commit();
  }

  // Swiping to collect: the claim's held points become spent, in the same write.
  // Claims from before holds existed were already spent, so only their status changes.
  function collectClaim(claim) {
    const batch = writeBatch(db);
    batch.update(itemDoc(claim.claimId), { status: 'collected', collectedAt: serverTimestamp() });
    if (claim.held === true) {
      batch.set(
        wallet(),
        { spent: increment(claim.points), held: increment(-claim.points), lastClaim: claim.claimId },
        { merge: true },
      );
    }
    return batch.commit();
  }

  // Cancelling a claim not yet collected: its held points are released.
  function cancelClaim(claim) {
    const batch = writeBatch(db);
    batch.update(itemDoc(claim.claimId), { status: 'cancelled', cancelledAt: serverTimestamp() });
    batch.set(wallet(), { held: increment(-claim.points), lastClaim: claim.claimId }, { merge: true });
    return batch.commit();
  }

  // Applies `change` to the list and saves what it added (awards) or collected (claims).
  // The list updates straight away; if the server rejects a write, Firestore puts it
  // back and `onRejected(error)` is called. (Offline writes wait rather than fail.)
  function update(change, onRejected) {
    const before = itemsRef.current;
    const next = change(before);
    if (next === before || !enabled) return before;
    const key = (item) => item.id ?? item.claimId;
    const old = new Map(before.map((item) => [key(item), item]));
    for (const item of next) {
      const previous = old.get(key(item));
      let write = null;
      if (!previous && kind === 'awards') write = saveAward(item);
      else if (!previous && kind === 'walks') write = saveWalk(item);
      else if (previous && kind === 'claims' && previous.status === 'ready' && item.status === 'collected')
        write = collectClaim(previous);
      else if (
        previous &&
        kind === 'claims' &&
        previous.status === 'ready' &&
        item.status === 'cancelled' &&
        previous.held === true
      )
        write = cancelClaim(previous);
      write?.catch((err) => {
        setSyncStatus('error');
        onRejected?.(err);
      });
    }
    itemsRef.current = next;
    setItems(next);
    return next;
  }

  // Creates a claim, registers its code and puts its points on hold, in one transaction.
  // Needs a connection: it only resolves once the server has checked the price,
  // the balance and that the code is new. Throws CODE_TAKEN if the code is in use.
  async function add(claim) {
    if (kind !== 'claims') throw new Error('add() is only for claims');
    await confirmed(
      runTransaction(db, async (transaction) => {
        await transaction.get(wallet());
        if ((await transaction.get(codeDoc(claim.claimId))).exists()) throw codeTaken();
        transaction.set(itemDoc(claim.claimId), {
          ...claim,
          held: true,
          status: 'ready',
          createdAt: serverTimestamp(),
          collectedAt: null,
        });
        transaction.set(codeDoc(claim.claimId), { kind: 'claim', uid: storageId, createdAt: serverTimestamp() });
        transaction.set(wallet(), { held: increment(claim.points), lastClaim: claim.claimId }, { merge: true });
      }),
      'You need to be online to claim a reward. Check your connection and try again.',
      'This claim could not be confirmed. Check your points balance and try again.',
    );
    return { ...claim, held: true, status: 'ready', createdAt: new Date().toISOString(), collectedAt: null };
  }

  // Sends a vet check / council registration check-in for the team to review,
  // with its code registered in the same write. Needs a connection, like claims,
  // so the owner knows it really arrived. Throws CODE_TAKEN if the code is in use.
  async function submit(checkin) {
    if (kind !== 'checkins') throw new Error('submit() is only for check-ins');
    await confirmed(
      runTransaction(db, async (transaction) => {
        if ((await transaction.get(codeDoc(checkin.id))).exists()) throw codeTaken();
        transaction.set(itemDoc(checkin.id), {
          type: checkin.type,
          code: checkin.id,
          reference: checkin.reference,
          status: 'pending',
          submittedAt: serverTimestamp(),
          tzOffsetMin: tzOffsetMin(),
        });
        transaction.set(codeDoc(checkin.id), { kind: 'checkin', uid: storageId, createdAt: serverTimestamp() });
      }),
      'You need to be online to send this. Check your connection and try again.',
      'This could not be sent. Check the reference number and try again.',
    );
  }

  return { ready: enabled ? ready : false, items, itemsRef, update, add, submit, error, syncStatus, syncNow: () => {} };
}
