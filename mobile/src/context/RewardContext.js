import { createContext, useContext } from 'react';
import { mergeClaims, spentPoints } from '../services/pointsCloudState';
import { useWalk } from './WalkContext';
import useSyncedList from './useSyncedList';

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
  // Claims are saved on the phone and synced to the account like walks (see useSyncedList).
  const list = useSyncedList({
    storageId, localKey: `vitail:reward-claims:v1:${storageId}`, docId: 'claims', merge: mergeClaims,
  });
  const { totalPoints: earnedPoints, ready: walkReady } = useWalk();
  const claims = list.items;
  const ready = list.ready && walkReady;
  // Points are spent the moment a claim is made, so a claim can't be made twice with the same points.
  const spent = spentPoints(claims);
  const balance = Math.max(0, earnedPoints - spent);

  function createClaim({ cafe, reward }) {
    if (!ready) {
      throw new Error('Reward claims are still loading.');
    }

    if (!cafe?.id || !reward?.id) {
      throw new Error('Please select a cafe and reward first.');
    }

    let claim = null;
    list.update((previous) => {
      // Re-check against the latest list so two quick taps can't overspend.
      const available = earnedPoints - spentPoints(previous);
      if (reward.points > available) return previous;
      claim = {
        claimId: makeClaimId(previous),
        cafeId: cafe.id,
        cafeName: cafe.name,
        rewardId: reward.id,
        rewardName: reward.name,
        points: reward.points,
        status: 'ready',
        createdAt: new Date().toISOString(),
        collectedAt: null,
      };
      return mergeClaims(previous, [claim]);
    });

    if (!claim) {
      const available = Math.max(0, earnedPoints - spentPoints(list.itemsRef.current));
      throw new Error(`Not enough points: ${reward.name} needs ${reward.points} pts and you have ${available} pts.`);
    }
    return claim;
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
