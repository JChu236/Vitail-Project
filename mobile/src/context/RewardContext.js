import { createContext, useContext, useState } from "react";
import { useWalk } from "./WalkContext";

const RewardContext = createContext(null);

export function RewardProvider({ children }) {
  const TEST_INITIAL_POINTS = 1000;
  const [availablePoints, setAvailablePoints] = useState(TEST_INITIAL_POINTS);
  const [claimedRewards, setClaimedRewards] = useState([]);

  const claimReward = (cost) => {
    if (!Number.isFinite(cost) || cost <= 0) {
      return false;
    }

    if (cost > availablePoints) {
      return false;
    }

    setAvailablePoints((current) => current - cost);
    return true;
  };

  const addClaimedReward = (reward, cafeName) => {
    setClaimedRewards((current) => [
      ...current,
      {
        ...reward,
        cafeName,
      },
    ]);
  };

  return (
    <RewardContext.Provider
      value={{
        availablePoints,
        claimReward,
        claimedRewards,
        addClaimedReward,
      }}
    >
      {children}
    </RewardContext.Provider>
  );
}

export function useRewards() {
  const value = useContext(RewardContext);

  if (!value) {
    throw new Error("useRewards must be used within RewardProvider");
  }

  return value;
}
