import { useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { useWalk } from "../context/WalkContext";
import { useRewards } from "../context/RewardContext";
import { useNavigation } from "@react-navigation/native";

const CAFES = [
  {
    id: "paws-and-brew",
    name: "Cafe1",
    distanceKm: 0.4,
    rewards: [
      {
        id: "coffee",
        name: "Regular Coffee",
        points: 300,
      },
      {
        id: "dog-treat",
        name: "Dog Treat",
        points: 180,
      },
    ],
  },
  {
    id: "green-leaf",
    name: "Cafe2",
    distanceKm: 0.8,
    rewards: [
      {
        id: "green-tea",
        name: "Green Tea",
        points: 250,
      },
      {
        id: "snack",
        name: "Snack",
        points: 200,
      },
    ],
  },
  {
    id: "corner-cafe",
    name: "Cafe3",
    distanceKm: 1.1,
    rewards: [
      {
        id: "latte",
        name: "Latte",
        points: 350,
      },
      {
        id: "cookie",
        name: "Cookie",
        points: 150,
      },
    ],
  },
];

export default function RewardClaimScreen() {
  const navigation = useNavigation();

  const { totalPoints } = useWalk();

  const { availablePoints, claimReward, claimedRewards, addClaimedReward } =
    useRewards();

  const [selectedCafe, setSelectedCafe] = useState(null);
  const [selectedReward, setSelectedReward] = useState(null);

  const canClaim =
    selectedReward !== null && availablePoints >= selectedReward.points;

  const handleExit = () => {
    setSelectedCafe(null);
    setSelectedReward(null);
    navigation.navigate("Map");
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <Pressable
        style={({ pressed }) => [styles.exitButton, pressed && styles.pressed]}
        onPress={handleExit}
      >
        <Text style={styles.exitButtonText}>← Exit</Text>
      </Pressable>

      <Text style={styles.title}>Walk Complete</Text>
      <Text style={styles.subtitle}>Choose a cafe</Text>
      <View style={styles.pointsCard}>
        <Text style={styles.pointsLabel}>YOUR POINTS</Text>
        <Text style={styles.pointsValue}>{availablePoints} pts</Text>
      </View>
      {claimedRewards.length > 0 && (
        <View style={styles.claimedSection}>
          <Text style={styles.sectionTitle}>My Claimed Rewards</Text>

          {claimedRewards.map((reward, index) => (
            <View key={`${reward.id}-${index}`} style={styles.claimedCard}>
              <Text style={styles.claimedTitle}>✓ {reward.name}</Text>

              <Text style={styles.claimedCafe}>{reward.cafeName}</Text>

              <Text style={styles.claimedPoints}>
                {reward.points} pts spent
              </Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.sectionTitle}>Nearby Cafes</Text>

      {CAFES.map((cafe) => (
        <Pressable
          key={cafe.id}
          style={({ pressed }) => [
            styles.cafeCard,
            selectedCafe?.id === cafe.id && styles.selectedCafe,
            pressed && styles.pressed,
          ]}
          onPress={() => setSelectedCafe(cafe)}
        >
          <View>
            <Text style={styles.cafeName}>{cafe.name}</Text>
            <Text style={styles.distance}>
              {cafe.distanceKm.toFixed(1)} km away
            </Text>
          </View>
        </Pressable>
      ))}

      {selectedCafe && (
        <View style={styles.rewardsSection}>
          <Text style={styles.sectionTitle}>Available Rewards</Text>

          {selectedCafe.rewards.map((reward) => (
            <Pressable
              key={reward.id}
              style={({ pressed }) => [
                styles.rewardCard,
                selectedReward?.id === reward.id && styles.selectedReward,
                pressed && styles.pressed,
              ]}
              onPress={() => setSelectedReward(reward)}
            >
              <View>
                <Text style={styles.rewardName}>{reward.name}</Text>
                <Text style={styles.rewardPoints}>{reward.points} pts</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {selectedReward && !canClaim && (
        <Text style={styles.insufficientText}>
          Not enough points for this reward.
        </Text>
      )}

      {selectedReward && (
        <Pressable
          disabled={!canClaim}
          style={({ pressed }) => [
            styles.confirmButton,
            !canClaim && styles.confirmButtonDisabled,
            pressed && canClaim && styles.pressed,
          ]}
          onPress={() => {
            if (!selectedReward || !canClaim) {
              return;
            }

            const success = claimReward(selectedReward.points);

            if (success) {
              addClaimedReward(selectedReward, selectedCafe.name);
              setSelectedReward(null);
            }
          }}
        >
          <Text style={styles.confirmButtonText}>Confirm Reward</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#F0EEE9",
  },
  title: {
    marginTop: 40,
    fontSize: 28,
    fontWeight: "800",
    color: "#263238",
  },
  subtitle: {
    marginTop: 6,
    fontSize: 16,
    color: "#687078",
  },
  sectionTitle: {
    marginTop: 32,
    marginBottom: 12,
    fontSize: 20,
    fontWeight: "800",
    color: "#263238",
  },
  cafeCard: {
    backgroundColor: "#FFFCF7",
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
  },
  cafeName: {
    fontSize: 17,
    fontWeight: "700",
    color: "#263238",
  },
  distance: {
    marginTop: 6,
    fontSize: 14,
    color: "#687078",
  },
  selectedCafe: {
    borderWidth: 2,
    borderColor: "#0F4C81",
  },
  pressed: {
    opacity: 0.8,
  },
  rewardsSection: {
    marginTop: 12,
  },
  rewardCard: {
    backgroundColor: "#FFFCF7",
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  rewardName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#263238",
  },
  rewardPoints: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "700",
    color: "#0F4C81",
  },
  selectedReward: {
    borderWidth: 2,
    borderColor: "#0F4C81",
  },
  confirmButton: {
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: "#0F4C81",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },

  confirmButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
  },

  pointsCard: {
    backgroundColor: "#FFFCF7",
    borderRadius: 18,
    padding: 18,
    marginTop: 20,
  },

  pointsLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#687078",
    letterSpacing: 1.2,
  },

  pointsValue: {
    marginTop: 6,
    fontSize: 28,
    fontWeight: "800",
    color: "#0F4C81",
  },

  confirmButtonDisabled: {
    backgroundColor: "#B8B5AE",
  },

  insufficientText: {
    marginTop: 8,
    marginBottom: 8,
    fontSize: 14,
    color: "#CD533B",
    textAlign: "center",
  },

  claimedCard: {
    backgroundColor: "#E8F1EA",
    borderRadius: 18,
    padding: 18,
    marginTop: 12,
  },

  claimedTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#2E6B42",
  },

  claimedRewardName: {
    marginTop: 8,
    fontSize: 18,
    fontWeight: "700",
    color: "#263238",
  },

  claimedPoints: {
    marginTop: 4,
    fontSize: 14,
    color: "#687078",
  },

  claimedSection: {
    marginTop: 20,
  },

  claimedCard: {
    backgroundColor: "#E8F1EA",
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
  },

  claimedTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#2E6B42",
  },

  claimedCafe: {
    marginTop: 6,
    fontSize: 14,
    color: "#263238",
  },

  claimedPoints: {
    marginTop: 4,
    fontSize: 13,
    color: "#687078",
  },

  exitButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 4,
  },

  exitButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F4C81",
  },
});
