import { useWalk } from '../context/WalkContext';
import { useDogProfile } from '../context/DogProfileContext';
import { useRewards } from '../context/RewardContext';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import DogAvatarButton from '../components/DogAvatarButton';
import { Ionicons } from '@expo/vector-icons';
import { nameFontSize } from '../services/names';
import { COLORS } from '../theme/colors';
import ProgressBar from '../components/ProgressBar';
import DailyGoalCard from '../components/home/DailyGoalCard';
import TodayProgress from '../components/home/TodayProgress';

// Only claim "saved to your account" once Firestore has confirmed the upload.
const SYNC_MESSAGES = {
  pending: 'Saving to your account…',
  syncing: 'Saving to your account…',
  synced: 'Saved to your account.',
  error: 'Can’t reach the cloud. Walks are saved on this device and will upload automatically.',
};

function greetingSize(name) {
  const fontSize = nameFontSize(name, 28, 10, 18);
  return { fontSize, lineHeight: Math.round(fontSize * 1.22) };
}

export default function HomeScreen({ navigation }) {
  const {
    dailyMeters,
    dailyPoints,
    isWalking,
    ready,
    error,
    streak,
    todayActive,
    syncStatus,
    syncNow,
    dailyActivityPoints,
    dailyVerificationPoints,
    dailyStreakBonusPoints,
    streakMessage,
    checkins,
  } = useWalk();
  const pendingCheckins = checkins.filter((c) => c.status === 'pending').length;
  const { dog } = useDogProfile();
  const { balance, heldPoints } = useRewards();

  const walkingProgress = dailyMeters / 5000;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.greetingRow}>
          <View style={styles.greetingCopy}>
            {/* Long names shrink the greeting rather than run off the screen. */}
            <Text style={[styles.greeting, greetingSize(dog.name)]}>
              Let's go walk with <Text style={styles.dogName}>{dog.name}</Text>
            </Text>
          </View>
          <DogAvatarButton size={64} />
        </View>

        <View style={styles.walkCard}>
          <Text style={styles.cardLabel}>TODAY'S WALK</Text>
          <View style={styles.distanceRow}>
            <Text style={styles.distance}>{Math.floor(dailyMeters).toLocaleString()}</Text>
            <Text style={styles.distanceUnit}> m</Text>
          </View>
          <ProgressBar value={walkingProgress} />
          <View style={styles.progressMeta}>
            <Text style={styles.walkMeta}>{Math.floor(dailyMeters).toLocaleString()} / 5,000 m earning cap</Text>
            <View style={styles.pointsPill}>
              <Text style={styles.pointsPillText}>+{dailyPoints} pts</Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}
            disabled={!ready}
            // Opens the Map tab, which starts the walk only once GPS is accurate.
            onPress={() => navigation.navigate('Map', isWalking ? undefined : { startWalk: Date.now() })}
            accessibilityRole="button"
            accessibilityLabel="Start Walk"
          >
            <Ionicons name="paw" size={20} color={COLORS.white} style={styles.startIcon} />
            <Text style={styles.startButtonText}>
              {isWalking ? 'View Walk' : ready ? 'Start Walk' : 'Loading Walks…'}
            </Text>
          </Pressable>
          {error ? (
            <Text accessibilityRole="alert" style={styles.helperText}>
              {error}
            </Text>
          ) : null}
        </View>

        <DailyGoalCard />

        {/* Lights up once today's goal is met. */}
        <View style={[styles.streakCard, todayActive && styles.streakCardHit]}>
          <View style={[styles.flameCircle, todayActive && styles.flameCircleHit]}>
            <Ionicons
              name={todayActive ? 'flame' : 'flame-outline'}
              size={todayActive ? 28 : 30}
              color={todayActive ? COLORS.white : COLORS.primary}
            />
          </View>
          <View style={styles.streakCopy}>
            <Text style={[styles.streakTitle, todayActive && styles.streakTitleHit]}>{streak}-day streak</Text>
            <Text style={[styles.streakCaption, todayActive && styles.streakCaptionHit]}>
              {streakMessage || (todayActive ? 'Goal met today!' : "Hit today's goal to keep it!")}
            </Text>
          </View>
          {todayActive ? (
            <View style={styles.streakTodayPill}>
              <Ionicons name="checkmark" size={14} color={COLORS.primary} />
              <Text style={styles.streakTodayText}>Today</Text>
            </View>
          ) : null}
        </View>

        <Pressable
          style={({ pressed }) => [styles.pointsCard, pressed && styles.pointsCardPressed]}
          onPress={() => navigation.navigate('Rewards', { from: 'balance' })}
          accessibilityRole="button"
          accessibilityLabel="View and redeem rewards"
        >
          <View>
            <Text style={styles.pointsLabel}>POINTS BALANCE</Text>
            <Text style={styles.totalPoints}>{balance.toLocaleString()} pts</Text>
            <Text style={styles.todayPointsLine}>
              +{dailyActivityPoints + dailyVerificationPoints + dailyStreakBonusPoints} today
              {heldPoints ? ` · ${heldPoints} on hold` : ''}
            </Text>
          </View>
          {/* Makes it obvious the card opens the rewards (same as History's balance card). */}
          <View style={styles.redeemButton}>
            <Text style={styles.redeemText}>Redeem ›</Text>
          </View>
        </Pressable>
        <View style={styles.syncRow}>
          <Text style={styles.syncText} accessibilityLiveRegion="polite">
            {SYNC_MESSAGES[syncStatus]}
          </Text>
          {syncStatus === 'error' ? (
            <Pressable onPress={syncNow} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.syncRetry}>Retry</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Check-ins: vet, council, and (soon) dog parks, restaurants and cafes. */}
        <Pressable
          onPress={() => navigation.navigate('CheckIns')}
          style={({ pressed }) => [styles.checkinCard, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Check in for bonus points${pendingCheckins ? `, ${pendingCheckins} waiting for review` : ''}`}
        >
          <View style={[styles.activityIcon, styles.activityIconPrimary]}>
            <Ionicons name="checkmark-done" size={20} color={COLORS.primary} />
          </View>
          <View style={styles.activityCopy}>
            <Text style={styles.activityTitle}>Check in</Text>
            <Text style={styles.activityCaption}>
              {pendingCheckins ? `${pendingCheckins} waiting for review` : 'Vet, council, dog parks & cafes'}
            </Text>
          </View>
          <Text style={styles.checkinPoints}>Up to +300</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
        </Pressable>

        <TodayProgress />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 32, gap: 16 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  greetingCopy: { flex: 1 },
  greeting: { color: COLORS.ink, fontSize: 28, fontWeight: '800', lineHeight: 34 },
  dogName: { color: COLORS.primary },
  walkCard: {
    overflow: 'hidden',
    backgroundColor: COLORS.card,
    borderRadius: 28,
    padding: 22,
    paddingTop: 24,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  cardLabel: { color: COLORS.primary, fontSize: 13, fontWeight: '800', letterSpacing: 1.2 },
  distanceRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 3, marginBottom: 12 },
  distance: { color: COLORS.ink, fontSize: 48, fontWeight: '800', letterSpacing: -1.5 },
  distanceUnit: { color: COLORS.muted, fontSize: 21, fontWeight: '700' },
  progressMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  walkMeta: { flex: 1, color: COLORS.muted, fontSize: 13 },
  pointsPill: { backgroundColor: COLORS.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  pointsPillText: { color: COLORS.primary, fontSize: 13, fontWeight: '800' },
  startButton: {
    minHeight: 58,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  startButtonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  startIcon: { marginRight: 9 },
  startButtonText: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  pressed: { opacity: 0.75 },
  helperText: { color: COLORS.muted, fontSize: 12, marginTop: 9 },
  pointsCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pointsCardPressed: { opacity: 0.9 },
  pointsLabel: { color: COLORS.primarySoft, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  totalPoints: { color: COLORS.white, fontSize: 29, fontWeight: '800', marginTop: 2 },
  checkinCard: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  checkinPoints: { color: COLORS.primary, fontSize: 13, fontWeight: '800', marginRight: 2 },
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -8, paddingHorizontal: 4 },
  syncText: { flex: 1, color: COLORS.muted, fontSize: 12 },
  syncRetry: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  todayPointsLine: { color: COLORS.primarySoft, fontSize: 13, fontWeight: '700', marginTop: 2 },
  redeemButton: {
    marginLeft: 'auto',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: COLORS.white,
  },
  redeemText: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  activityIconPrimary: { backgroundColor: COLORS.primarySoft },
  activityCopy: { flex: 1 },
  activityTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  activityCaption: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  streakCard: {
    borderRadius: 26,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 20,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
  },
  flameCircle: { width: 36, alignItems: 'center', justifyContent: 'center' },
  // Hit today: a soft copper tint (the points card below is the bold one).
  streakCardHit: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  flameCircleHit: { width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.primary },
  streakTitleHit: { color: COLORS.ink },
  streakCaptionHit: { color: COLORS.primary, fontWeight: '700' },
  streakTodayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginLeft: 8,
  },
  streakTodayText: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  streakCopy: { marginLeft: 16, flex: 1 },
  streakTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  streakCaption: { color: COLORS.muted, fontSize: 14, marginTop: 4 },
});
