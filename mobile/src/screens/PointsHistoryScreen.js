import { StyleSheet, Text, View, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRewards } from '../context/RewardContext';
import { useNavigation } from '@react-navigation/native';
import DogAvatarButton from '../components/DogAvatarButton';

const COLORS = {
  parchment: '#F0EEE9',
  ink: '#263238',
  muted: '#687078',
  card: '#FFFCF7',
  blue: '#0F4C81',
  green: '#2E6B57',
};

const formatDate = (isoDate) =>
  new Date(isoDate).toLocaleDateString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export default function PointsHistoryScreen() {
  const { claims, ready } = useRewards();
  const navigation = useNavigation();

  function openClaim(claim) {
    if (claim.status !== 'collected') {
      navigation.navigate('Rewards', { claimId: claim.claimId });
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Points History</Text>
            <Text style={styles.subtitle}>
              Your reward claims and unique claim IDs
            </Text>
          </View>
          <DogAvatarButton />
        </View>

        {!ready ? (
          <Text style={styles.loading}>Loading claim history…</Text>
        ) : claims.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No reward claims yet</Text>
            <Text style={styles.emptyText}>
              Complete a walk and claim a reward to generate your first claim
              ID.
            </Text>
          </View>
        ) : (
          claims.map((claim) => (
            <Pressable
              key={claim.claimId}
              disabled={claim.status === 'collected'}
              onPress={() => openClaim(claim)}
              style={({ pressed }) => [
                styles.claimCard,
                claim.status !== 'collected' && styles.claimCardPressable,
                pressed && claim.status !== 'collected' && styles.claimCardPressed,
              ]}
              accessibilityRole={claim.status !== 'collected' ? 'button' : undefined}
              accessibilityLabel={
                claim.status !== 'collected'
                  ? `Open ${claim.rewardName} claim ${claim.claimId}`
                  : `${claim.rewardName} claim ${claim.claimId}, already collected`
              }
            >
              <View style={styles.topRow}>
                <View style={styles.statusRow}>
                  <View
                    style={[
                      styles.statusDot,
                      claim.status === 'collected' && styles.collectedDot,
                    ]}
                  />
                  <Text
                    style={[
                      styles.status,
                      claim.status === 'collected' && styles.collectedText,
                    ]}
                  >
                    {claim.status === 'collected'
                      ? 'Collected'
                      : 'Ready to collect'}
                  </Text>
                </View>
                <Text style={styles.date}>{formatDate(claim.createdAt)}</Text>
              </View>

              <Text style={styles.rewardName}>{claim.rewardName}</Text>
              <Text style={styles.cafeName}>{claim.cafeName}</Text>

              <View style={styles.claimIdRow}>
                <View>
                  <Text style={styles.label}>CLAIM ID</Text>
                  <Text style={styles.claimId}>{claim.claimId}</Text>
                </View>
                <View style={styles.pointsBox}>
                  <Text style={styles.points}>{claim.points}</Text>
                  <Text style={styles.pointsLabel}>PTS</Text>
                </View>
              </View>

              {claim.status !== 'collected' ? (
                <Text style={styles.tapHint}>Tap to open and swipe to collect</Text>
              ) : null}
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.parchment,
  },
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  header: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    color: COLORS.ink,
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 15,
  },
  loading: {
    marginTop: 28,
    color: COLORS.muted,
    textAlign: 'center',
  },
  emptyCard: {
    marginTop: 28,
    padding: 22,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    alignItems: 'center',
  },
  emptyTitle: {
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  emptyText: {
    marginTop: 8,
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  claimCard: {
    marginTop: 16,
    padding: 18,
    borderRadius: 18,
    backgroundColor: COLORS.card,
  },
  claimCardPressable: {
    borderWidth: 1,
    borderColor: '#E2DED5',
  },
  claimCardPressed: {
    opacity: 0.78,
  },
  tapHint: {
    marginTop: 13,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: '#DDD9D0',
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: '700',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.blue,
    marginRight: 7,
  },
  collectedDot: {
    backgroundColor: COLORS.green,
  },
  status: {
    color: COLORS.blue,
    fontSize: 13,
    fontWeight: '800',
  },
  collectedText: {
    color: COLORS.green,
  },
  date: {
    color: COLORS.muted,
    fontSize: 12,
  },
  rewardName: {
    marginTop: 16,
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  cafeName: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 14,
  },
  claimIdRow: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#DDD9D0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  claimId: {
    marginTop: 5,
    color: COLORS.blue,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
  pointsBox: {
    alignItems: 'flex-end',
  },
  points: {
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  pointsLabel: {
    marginTop: 1,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
  },
});
