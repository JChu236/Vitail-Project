import { createContext, useContext, useRef } from 'react';
import { mergeClaims, spentPoints } from '../services/pointsCloudState';
import { useWalk } from './WalkContext';
import useSyncedList from './useSyncedList';
import useCloudLedger from './useCloudLedger';

const RewardContext = createContext(null);

const makeClaimId = (existingClaims) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  // The timestamp makes IDs sortable, while the random suffix prevents
  // collisions when several claims are created close together.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let randomPart = '';
    for (let i = 0; i < 6; i += 1) {
      randomPart += chars[Math.floor(Math.random() * chars.length)];
    }

    const timePart = Date.now().toString(36).slice(-6).toUpperCase();
    const id = `VT${timePart}${randomPart}`;

    if (!existingClaims.some((claim) => claim.claimId === id)) {
      return id;
    }
  }

  // This should be practically unreachable, but still gives us a unique
  // value if Math.random happens to collide repeatedly.
  return `VT${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1e9)
    .toString(36)
    .toUpperCase()}`;
};

export function RewardProvider({ children, storageId }) {
  // Guests keep claims on this phone; signed-in accounts save each claim to
  // Firestore, where the security rules check its price and the balance.
  const isGuest = storageId === 'guest';
  const localList = useSyncedList({
    storageId, localKey: `vitail:reward-claims:v1:${storageId}`, docId: 'claims', merge: mergeClaims, cloud: false,
  });
  const cloudList = useCloudLedger({ storageId, kind: 'claims', enabled: !isGuest, sort: (items) => mergeClaims([], items) });
  const list = isGuest ? localList : cloudList;
  const { totalPoints: earnedPoints, ready: walkReady } = useWalk();
  const claiming = useRef(false);
  const claims = list.items;
  const ready = list.ready && walkReady;
  // Points are spent the moment a claim is made, so a claim can't be made twice with the same points.
  const spent = spentPoints(claims);
  const balance = Math.max(0, earnedPoints - spent);

  // Resolves with the new claim once it's saved (for signed-in accounts, once the
  // server has accepted it). Throws with a message to show if it can't be made.
  async function createClaim({ cafe, reward }) {
    if (!ready) {
      throw new Error('Reward claims are still loading.');
    }

    if (!cafe?.id || !reward?.id) {
      throw new Error('Please select a cafe and reward first.');
    }

    // One claim at a time, so two quick taps can't overspend.
    if (claiming.current) throw new Error('Already claiming a reward…');
    const available = earnedPoints - spentPoints(list.itemsRef.current);
    if (reward.points > available) {
      throw new Error(`Not enough points: ${reward.name} needs ${reward.points} pts and you have ${Math.max(0, available)} pts.`);
    }

    claiming.current = true;
    try {
      return await list.add({
        claimId: makeClaimId(list.itemsRef.current),
        cafeId: cafe.id,
        cafeName: cafe.name,
        rewardId: reward.id,
        rewardName: reward.name,
        points: reward.points,
        status: 'ready',
        createdAt: new Date().toISOString(),
        collectedAt: null,
      });
    } finally {
      claiming.current = false;
    }
  }

  function markCollected(claimId) {
    list.update((previous) => {
      const target = previous.find((claim) => claim.claimId === claimId);
      if (!target || target.status === 'collected') return previous;
      return mergeClaims(previous, [{ ...target, status: 'collected', collectedAt: new Date().toISOString() }]);
    });
  }

  function getClaim(claimId) {
    return claims.find((claim) => claim.claimId === claimId) || null;
  }

  return (
    <RewardContext.Provider
      value={{
        ready,
        error: list.error,
        claims,
        createClaim,
        markCollected,
        getClaim,
        balance,
        spentPoints: spent,
        canAfford: (points) => ready && points <= balance,
      }}
    >
      {children}
    </RewardContext.Provider>
  );
}

export function useRewards() {
  const value = useContext(RewardContext);

  if (!value) {
    throw new Error('useRewards must be used within RewardProvider');
  }

  return value;
}
