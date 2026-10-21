import { createContext, useContext } from 'react';
import { useWalk } from './WalkContext';

const RewardContext = createContext(null);
export function RewardProvider({ children }) {
  const { ready, error, saving, isWalking, rewardClaims, updateRewardClaim, pointsBalance } = useWalk();
  const createClaim = ({ cafe, reward, claimId }) => updateRewardClaim('create', {
    claimId: claimId || `VT${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
    cafeId: cafe?.id, rewardId: reward?.id,
  });
  return <RewardContext.Provider value={{ ready, error, saving, isWalking, claims: rewardClaims, pointsBalance,
    createClaim, markCollected: (claimId) => updateRewardClaim('collect', { claimId }),
    getClaim: (id) => rewardClaims.find((c) => c.claimId === id) || null }}>{children}</RewardContext.Provider>;
}
export function useRewards() {
  const value = useContext(RewardContext);
  if (!value) throw new Error('Rewards provider is missing.');
  return value;
}
