import { useEffect, useRef, useState } from 'react';
import {
  collection, doc, increment, onSnapshot, runTransaction, serverTimestamp, writeBatch,
} from 'firebase/firestore';
import { db } from '../services/firebase';

// Signed-in accounts keep each award (users/{uid}/awards) and each reward claim
// (users/{uid}/claims) as its own Firestore record, written together with the
// running totals in users/{uid}/walkState/wallet so the security rules in
// firebase/firestore.rules can check every change on the server.
//
// Same shape as useSyncedList: { ready, items, itemsRef, update, add, error, syncStatus, syncNow }.
// `kind` is 'awards', 'claims' or 'walks'; `sort` orders the list the way the app expects.

const CLAIM_TIMEOUT_MS = 15000;
const tzOffsetMin = () => -new Date().getTimezoneOffset();

function fromAwardDoc(snapshot) {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  return { id: snapshot.id, type: data.type, points: data.points, date: data.date, at: data.at?.toMillis?.() ?? Date.now() };
}

function fromWalkDoc(snapshot) {
  return { id: snapshot.id, ...snapshot.data() };
}

function fromClaimDoc(snapshot) {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  const iso = (value) => (value?.toDate ? value.toDate().toISOString() : value ?? null);
  return { ...data, createdAt: iso(data.createdAt) || new Date().toISOString(), collectedAt: iso(data.collectedAt) };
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
    return onSnapshot(collection(db, 'users', storageId, kind), { includeMetadataChanges: true }, (snapshot) => {
      const fromDoc = { awards: fromAwardDoc, claims: fromClaimDoc, walks: fromWalkDoc }[kind];
      const list = sortRef.current(snapshot.docs.map(fromDoc));
      itemsRef.current = list;
      setItems(list);
      setReady(true);
      setSyncStatus((s) => (snapshot.metadata.hasPendingWrites ? 'pending' : s === 'error' ? s : 'synced'));
    }, () => {
      setError({ claims: 'Could not load your reward claims.', walks: 'Could not load your walk history.' }[kind] || 'Could not load your points.');
      setSyncStatus('error');
    });
  }, [enabled, storageId, kind]);

  // An award and the matching wallet increase, in one write. Works offline: Firestore
  // sends it when back online, and the rules still check it then.
  function saveAward(record) {
    const batch = writeBatch(db);
    batch.set(itemDoc(record.id), {
      type: record.type, points: record.points, date: record.date, at: serverTimestamp(), tzOffsetMin: tzOffsetMin(),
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

  function collectClaim(claimId) {
    const batch = writeBatch(db);
    batch.update(itemDoc(claimId), { status: 'collected', collectedAt: serverTimestamp() });
    return batch.commit();
  }

  // Applies `change` to the list and saves what it added (awards) or collected (claims).
  // The list updates straight away; if the server rejects a write, Firestore puts it back.
  function update(change) {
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
      else if (previous && kind === 'claims' && previous.status === 'ready' && item.status === 'collected') write = collectClaim(item.claimId);
      write?.catch(() => setSyncStatus('error'));
    }
    itemsRef.current = next;
    setItems(next);
    return next;
  }

  // Creates a claim and spends its points in one transaction. Needs a connection:
  // it only resolves once the server has checked the price and the balance.
  async function add(claim) {
    if (kind !== 'claims') throw new Error('add() is only for claims');
    const confirm = runTransaction(db, async (transaction) => {
      await transaction.get(wallet());
      transaction.set(itemDoc(claim.claimId), { ...claim, status: 'ready', createdAt: serverTimestamp(), collectedAt: null });
      transaction.set(wallet(), { spent: increment(claim.points), lastClaim: claim.claimId }, { merge: true });
    });
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), CLAIM_TIMEOUT_MS));
    try {
      await Promise.race([confirm, timeout]);
    } catch (err) {
      throw new Error(err?.message === 'timeout' || err?.code === 'unavailable'
        ? 'You need to be online to claim a reward. Check your connection and try again.'
        : 'This claim could not be confirmed. Check your points balance and try again.');
    }
    return { ...claim, status: 'ready', createdAt: new Date().toISOString(), collectedAt: null };
  }

  return { ready: enabled ? ready : false, items, itemsRef, update, add, error, syncStatus, syncNow: () => {} };
}
