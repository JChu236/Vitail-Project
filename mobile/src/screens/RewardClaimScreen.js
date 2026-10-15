import { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import DogAvatarButton from "../components/DogAvatarButton";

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
  const [selectedCafe, setSelectedCafe] = useState(null);
  const [selectedReward, setSelectedReward] = useState(null);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>Walk Complete</Text>
          <Text style={styles.subtitle}>Choose a cafe</Text>
        </View>
        <DogAvatarButton />
      </View>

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
      {selectedReward && (
        <Pressable
          style={({ pressed }) => [
            styles.confirmButton,
            pressed && styles.pressed,
          ]}
          onPress={() => {}}
        >
          <Text style={styles.confirmButtonText}>Confirm Reward</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#F0EEE9",
  },
  header: {
    marginTop: 40,
    flexDirection: "row",
    alignItems: "center",
  },
  headerCopy: {
    flex: 1,
  },
  title: {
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
});
