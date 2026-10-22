import { createContext, useContext, useRef } from 'react';
import { heldPoints, mergeClaims, spentPoints } from '../services/pointsCloudState';
import { CODE_TAKEN, makeReferenceCode } from '../services/referenceCodes';
import { useWalk } from './WalkContext';
import { useDogProfile } from './DogProfileContext';
import { rewardsUnlocked } from '../services/microchip';
import useSyncedList from './useSyncedList';
import useCloudLedger from './useCloudLedger';

const RewardContext = createContext(null);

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
  const { microchip } = useDogProfile();
  const claiming = useRef(false);
  const claims = list.items;
  const ready = list.ready && walkReady;
  // Claiming puts a reward's points on hold; they're only spent once it's swiped
  // as collected (or released if the claim is cancelled). The balance counts
  // spent points only; held points can't be used for another reward.
  const spent = spentPoints(claims);
  const held = heldPoints(claims);
  const balance = Math.max(0, earnedPoints - spent);
  const available = Math.max(0, balance - held);

  // Resolves with the new claim once it's saved (for signed-in accounts, once the
  // server has accepted it). Throws with a message to show if it can't be made.
  async function createClaim({ cafe, reward }) {
    if (!ready) {
      throw new Error('Reward claims are still loading.');
    }

    if (!cafe?.id || !reward?.id) {
      throw new Error('Please select a cafe and reward first.');
    }

    // Rewards unlock once the dog's microchip is confirmed (the rules check this too).
    if (!rewardsUnlocked(microchip)) {
      throw new Error("Rewards unlock once your dog's microchip ID is confirmed.");
    }

    // One claim at a time, so two quick taps can't overspend.
    if (claiming.current) throw new Error('Already claiming a reward…');
    const current = list.itemsRef.current;
    const free = earnedPoints - spentPoints(current) - heldPoints(current);
    if (reward.points > free) {
      throw new Error(`Not enough points: ${reward.name} needs ${reward.points} pts and you have ${Math.max(0, free)} pts free.`);
    }

    claiming.current = true;
    try {
      // Each claim gets its own reference code (VT…). In the unlikely case the
      // code is already taken, make another and try again.
      const used = list.itemsRef.current.map((claim) => claim.claimId);
      for (let attempt = 0; ; attempt += 1) {
        const claimId = makeReferenceCode('claim', used);
        try {
          return await list.add({
            claimId,
            cafeId: cafe.id,
            cafeName: cafe.name,
            rewardId: reward.id,
            rewardName: reward.name,
            points: reward.points,
            status: 'ready',
            createdAt: new Date().toISOString(),
            collectedAt: null,
          });
        } catch (err) {
          if (err?.code !== CODE_TAKEN || attempt >= 4) throw err;
          used.push(claimId);
        }
      }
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

  // Not collecting it after all: the held points go back to the balance.
  function cancelClaim(claimId) {
    list.update((previous) => {
      const target = previous.find((claim) => claim.claimId === claimId);
      if (!target || target.status !== 'ready') return previous;
      return mergeClaims(previous, [{ ...target, status: 'cancelled', cancelledAt: new Date().toISOString() }]);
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
        cancelClaim,
        getClaim,
        balance,
        spentPoints: spent,
        heldPoints: held,
        available,
        canAfford: (points) => ready && points <= available,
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
