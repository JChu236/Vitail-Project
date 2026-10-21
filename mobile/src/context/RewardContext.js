import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
  const [claims, setClaims] = useState([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  const storageKey = `vitail:reward-claims:v1:${storageId}`;

  useEffect(() => {
    let mounted = true;

    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        const saved = raw ? JSON.parse(raw) : [];

        if (!Array.isArray(saved)) {
          throw new Error('Invalid reward claim data');
        }

        if (mounted) {
          setClaims(saved);
          setReady(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('Could not load reward claims. Reload before creating a new claim.');
        }
      });

    return () => {
      mounted = false;
    };
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;

    AsyncStorage.setItem(storageKey, JSON.stringify(claims)).catch(() => {
      setError('Reward claim could not be saved on this device.');
    });
  }, [claims, ready, storageKey]);

  function createClaim({ cafe, reward }) {
    if (!ready) {
      throw new Error('Reward claims are still loading.');
    }

    if (!cafe?.id || !reward?.id) {
      throw new Error('Please select a cafe and reward first.');
    }

    const now = new Date().toISOString();
    const claim = {
      claimId: makeClaimId(claims),
      cafeId: cafe.id,
      cafeName: cafe.name,
      rewardId: reward.id,
      rewardName: reward.name,
      points: reward.points,
      status: 'ready',
      createdAt: now,
      collectedAt: null,
    };

    setClaims((previous) => [claim, ...previous]);
    return claim;
  }

  function markCollected(claimId) {
    setClaims((previous) =>
      previous.map((claim) =>
        claim.claimId === claimId
          ? {
              ...claim,
              status: 'collected',
              collectedAt: new Date().toISOString(),
            }
          : claim
      )
    );
  }

  function getClaim(claimId) {
    return claims.find((claim) => claim.claimId === claimId) || null;
  }

  return (
    <RewardContext.Provider
      value={{
        ready,
        error,
        claims,
        createClaim,
        markCollected,
        getClaim,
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
