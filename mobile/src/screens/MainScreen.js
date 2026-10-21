import { useMemo, useState } from 'react';
import { useWalk } from '../context/WalkContext';
import { useDogProfile } from '../context/DogProfileContext';
import { useUserProfile } from '../context/UserProfileContext';
import { useRewards } from '../context/RewardContext';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DailyGoalSlider from '../components/DailyGoalSlider';
import DogAvatarButton from '../components/DogAvatarButton';
import { suggestWalkGoal, suggestWalkGoalRange } from '../services/walkGoal';

// Only claim "saved to your account" once Firestore has confirmed the upload.
const SYNC_MESSAGES = {
  local: 'Saved on this device. Sign in from Settings to save walks to your account.',
  pending: 'Saving to your account…',
  syncing: 'Saving to your account…',
  synced: 'Saved to your account.',
  error: 'Can’t reach the cloud. Walks are saved on this device and will upload automatically.',
};

const COLORS = {
  parchment: '#F0EEE9',
  blue: '#0F4C81',
  copper: '#CD533B',
  moss: '#8EA604',
  ink: '#263238',
  muted: '#687078',
  card: '#FFFCF7',
  track: '#DDD9D0',
  white: '#FFFFFF',
};

// 5am-12pm -> morning, 12pm-7pm -> afternoon, 7pm-5am -> night.
function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'GOOD MORNING';
  if (hour >= 12 && hour < 19) return 'GOOD AFTERNOON';
  return 'GOOD NIGHT';
}

function ProgressBar({ value, color = COLORS.blue }) {
  const percentage = `${Math.min(Math.max(value, 0), 1) * 100}%`;

  return (
    <View
      style={styles.progressTrack}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(Math.max(value, 0), 1) * 100) }}
    >
      <View style={[styles.progressFill, { width: percentage, backgroundColor: color }]} />
    </View>
  );
}

export default function MainScreen({ navigation }) {
  const {
    dailyMeters, dailyPoints, startWalk, isWalking, ready, error, streak, todayActive,
    dailyGoalKm: dailyGoal, setDailyGoalKm, syncStatus, syncNow,
    dailyActivityPoints, dailyVerificationPoints, dailyGoalPoints, dailyCheckInPoints,
  } = useWalk();
  const { dog } = useDogProfile();
  const { balance } = useRewards();
  const { name: userName } = useUserProfile();

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(dailyGoal);

  const goalTraits = {
    breedId: dog.breedId,
    isBrachycephalic: dog.breedId === 'other' ? dog.isBrachycephalic : undefined,
    ageMonths: dog.ageMonths,
    weightKg: dog.weightKg,
    exerciseLevel: dog.exerciseLevel,
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const suggestion = useMemo(() => suggestWalkGoal(goalTraits), [
    dog.breedId, dog.isBrachycephalic, dog.ageMonths, dog.weightKg, dog.exerciseLevel,
  ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const goalRange = useMemo(() => suggestWalkGoalRange(goalTraits), [
    dog.breedId, dog.isBrachycephalic, dog.ageMonths, dog.weightKg, dog.exerciseLevel,
  ]);

  function startEditingGoal() {
    setGoalDraft(Math.min(goalRange.max, Math.max(goalRange.min, dailyGoal)));
    setEditingGoal(true);
  }

  function cancelEditingGoal() {
    setEditingGoal(false);
  }

  function saveGoal() {
    setDailyGoalKm(goalDraft);
    setEditingGoal(false);
  }

  const walkingProgress = dailyMeters / 5000;
  const walkedKm = dailyMeters / 1000;
  const goalProgress = walkedKm / dailyGoal;
  const distanceRemaining = Math.max(dailyGoal - walkedKm, 0);
  const goalComplete = todayActive;
  const greetingName = userName;
  const greeting = getGreeting();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.greetingRow}>
          <View style={styles.greetingCopy}>
            <Text style={styles.eyebrow}>{greeting}</Text>
            <Text style={styles.greeting}>Hello{greetingName ? `, ${greetingName}` : ''}!</Text>
            <Text style={styles.subGreeting}>
              Ready for a walk with <Text style={styles.dogName}>{dog.name}</Text>?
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
            <Text style={styles.walkMeta}>
              {Math.floor(dailyMeters).toLocaleString()} / 5,000 m earning cap
            </Text>
            <View style={styles.pointsPill}>
              <Text style={styles.pointsPillText}>+{dailyPoints} pts</Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}
            disabled={!ready}
            onPress={() => { navigation.navigate('Map'); startWalk(); }}
            accessibilityRole="button"
            accessibilityLabel="Start Walk"
          >
            <Text style={styles.startIcon}>🐾</Text>
            <Text style={styles.startButtonText}>{isWalking ? 'View Walk' : ready ? 'Start Walk' : 'Loading Walks…'}</Text>
          </Pressable>
          {error ? <Text accessibilityRole="alert" style={styles.helperText}>{error}</Text> : null}
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.goalInfo}>
              <Text style={styles.sectionTitle}>Daily Goal</Text>
              {!editingGoal ? (
                <Text style={styles.goalValue}>
                  {walkedKm.toFixed(1)} <Text style={styles.goalTotal}>/ {dailyGoal} km</Text>
                </Text>
              ) : null}
            </View>
            {editingGoal ? (
              <View style={styles.editActions}>
                <Pressable
                  onPress={cancelEditingGoal}
                  style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.ghostBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={saveGoal}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryBtnText}>Save</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.goalHeaderActions}>
                <Pressable
                  onPress={startEditingGoal}
                  style={({ pressed }) => [styles.editPill, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Edit daily goal"
                >
                  <Text style={styles.editPillText}>✎</Text>
                </Pressable>
                <View style={[styles.goalBadge, goalComplete && styles.goalBadgeComplete]}>
                  <Text style={[styles.goalBadgeText, goalComplete && styles.goalBadgeTextComplete]}>
                    {goalComplete ? '✓ Complete' : `${Math.round(distanceRemaining * 1000)} m to go`}
                  </Text>
                </View>
              </View>
            )}
          </View>
          {editingGoal ? (
            <View style={styles.goalSliderWrap}>
              <DailyGoalSlider
                minKm={goalRange.min}
                maxKm={goalRange.max}
                suggestedKm={suggestion.km}
                valueKm={goalDraft}
                onChange={setGoalDraft}
                step={0.125}
              />
            </View>
          ) : (
            <>
              <ProgressBar value={goalProgress} color={goalComplete ? COLORS.moss : COLORS.copper} />
              <Text style={styles.helperText}>Complete your personal goal for +20 pts</Text>
            </>
          )}
        </View>

        <Pressable
          style={({ pressed }) => [styles.pointsCard, pressed && styles.pointsCardPressed]}
          onPress={() => navigation.navigate('Rewards')}
          accessibilityRole="button"
          accessibilityLabel="View and redeem rewards"
        >
          <View>
            <Text style={styles.pointsLabel}>POINTS BALANCE</Text>
            <Text style={styles.totalPoints}>{balance.toLocaleString()} pts</Text>
          </View>
          <View style={styles.todayPoints}>
            <Text style={styles.todayPointsValue}>+{dailyActivityPoints + dailyVerificationPoints}</Text>
            <Text style={styles.todayPointsLabel}>today</Text>
          </View>
        </Pressable>
        <View style={styles.syncRow}>
          <Text style={styles.syncText} accessibilityLiveRegion="polite">{SYNC_MESSAGES[syncStatus]}</Text>
          {syncStatus === 'error' ? (
            <Pressable onPress={syncNow} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.syncRetry}>Retry</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Today's Progress</Text>
          <Text style={styles.helperText}>Daily Activity: {dailyActivityPoints} / 72 pts</Text>
          {dailyVerificationPoints > 0 ? (
            <Text style={styles.helperText}>Verification rewards: +{dailyVerificationPoints} pts (separate)</Text>
          ) : null}
          <View style={styles.activityRow}>
            <View style={[styles.activityIcon, styles.activityIconBlue]}>
              <Text style={styles.activityEmoji}>🐾</Text>
            </View>
            <View style={styles.activityCopy}>
              <Text style={styles.activityTitle}>Walking</Text>
              <Text style={styles.activityCaption}>{Math.floor(dailyMeters).toLocaleString()} m recorded</Text>
            </View>
            <Text style={styles.activityPoints}>{dailyPoints} / 40 pts</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.activityRow}>
            <View style={[styles.activityIcon, styles.activityIconMoss]}>
              <Text style={styles.activityEmoji}>◎</Text>
            </View>
            <View style={styles.activityCopy}>
              <Text style={styles.activityTitle}>Daily Goal</Text>
              <Text style={styles.activityCaption}>
                {goalComplete ? 'Goal complete' : `${Math.round(goalProgress * 100)}% complete`}
              </Text>
            </View>
            <Text style={[styles.activityPoints, !dailyGoalPoints && styles.activityPending]}>
              {dailyGoalPoints ? '+20 pts' : 'In progress'}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.activityRow}>
            <View style={[styles.activityIcon, styles.activityIconBlue]}>
              <Text style={styles.activityEmoji}>📍</Text>
            </View>
            <View style={styles.activityCopy}>
              <Text style={styles.activityTitle}>Venue Check-in</Text>
              <Text style={styles.activityCaption}>Verified geofence · once per day</Text>
            </View>
            <Text style={styles.activityPoints}>{dailyCheckInPoints} / 12 pts</Text>
          </View>
        </View>

        <View style={styles.streakCard}>
          <View style={styles.flameCircle}>
            <Text style={styles.flame}>🔥</Text>
          </View>
          <View style={styles.streakCopy}>
            <Text style={styles.streakTitle}>{streak} day streak</Text>
            <Text style={styles.streakCaption}>
              {todayActive ? 'Daily goal met — streak safe for today!' : "Hit today's daily goal to keep it going!"}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 32, gap: 16 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  greetingCopy: { flex: 1 },
  eyebrow: { color: COLORS.copper, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  greeting: { color: COLORS.ink, fontSize: 28, fontWeight: '800', marginTop: 4 },
  subGreeting: { color: COLORS.muted, fontSize: 16, marginTop: 5 },
  dogName: { color: COLORS.blue, fontWeight: '800' },
  walkCard: { overflow: 'hidden', backgroundColor: COLORS.card, borderRadius: 28, padding: 22, paddingTop: 24, shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  cardLabel: { color: COLORS.blue, fontSize: 13, fontWeight: '800', letterSpacing: 1.2 },
  distanceRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 3, marginBottom: 12 },
  distance: { color: COLORS.ink, fontSize: 48, fontWeight: '800', letterSpacing: -1.5 },
  distanceUnit: { color: COLORS.muted, fontSize: 21, fontWeight: '700' },
  progressTrack: { height: 10, borderRadius: 10, backgroundColor: COLORS.track, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 10 },
  progressMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  walkMeta: { flex: 1, color: COLORS.muted, fontSize: 13 },
  pointsPill: { backgroundColor: '#E6EBCB', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  pointsPillText: { color: '#617005', fontSize: 13, fontWeight: '800' },
  startButton: { minHeight: 58, borderRadius: 20, backgroundColor: COLORS.blue, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 20, shadowColor: COLORS.blue, shadowOpacity: 0.24, shadowRadius: 8, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  startButtonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  startIcon: { fontSize: 20, marginRight: 9 },
  startButtonText: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  sectionCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 19 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 13 },
  sectionTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  goalInfo: { flex: 1 },
  goalValue: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginTop: 3 },
  goalTotal: { color: COLORS.muted, fontSize: 15, fontWeight: '600' },
  goalHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalBadge: { backgroundColor: '#F7E4DE', borderRadius: 16, paddingHorizontal: 11, paddingVertical: 7 },
  goalBadgeComplete: { backgroundColor: '#E6EBCB' },
  goalBadgeText: { color: COLORS.copper, fontSize: 12, fontWeight: '800' },
  goalBadgeTextComplete: { color: '#617005' },
  goalSliderWrap: { marginTop: 4, marginBottom: 2 },
  editPill: { backgroundColor: '#DDEAF3', borderRadius: 16, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  editPillText: { color: COLORS.blue, fontSize: 13, fontWeight: '800' },
  editActions: { flexDirection: 'row', gap: 8 },
  ghostBtn: { borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: '#EFE9DF' },
  ghostBtnText: { color: COLORS.muted, fontSize: 13, fontWeight: '800' },
  primaryBtn: { borderRadius: 16, paddingHorizontal: 15, paddingVertical: 7, backgroundColor: COLORS.blue },
  primaryBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.75 },
  helperText: { color: COLORS.muted, fontSize: 12, marginTop: 9 },
  pointsCard: { backgroundColor: COLORS.blue, borderRadius: 22, paddingHorizontal: 20, paddingVertical: 18, flexDirection: 'row', alignItems: 'center' },
  pointsCardPressed: { opacity: 0.9 },
  pointsLabel: { color: '#BDD0E1', fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  totalPoints: { color: COLORS.white, fontSize: 29, fontWeight: '800', marginTop: 2 },
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -8, paddingHorizontal: 4 },
  syncText: { flex: 1, color: COLORS.muted, fontSize: 12 },
  syncRetry: { color: COLORS.blue, fontSize: 12, fontWeight: '800' },
  todayPoints: { marginLeft: 'auto', alignItems: 'center', backgroundColor: '#286493', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 9 },
  todayPointsValue: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  todayPointsLabel: { color: '#D7E4EF', fontSize: 11, marginTop: 1 },
  activityRow: { flexDirection: 'row', alignItems: 'center', marginTop: 15 },
  activityIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  activityIconBlue: { backgroundColor: '#DDEAF3' },
  activityIconMoss: { backgroundColor: '#E9ECCF' },
  activityEmoji: { fontSize: 18, color: '#697806', fontWeight: '900' },
  activityCopy: { flex: 1 },
  activityTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  activityCaption: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  activityPoints: { color: COLORS.blue, fontSize: 13, fontWeight: '800' },
  activityPending: { color: COLORS.copper },
  divider: { height: 1, backgroundColor: '#E8E3DA', marginTop: 15, marginLeft: 51 },
  streakCard: { borderRadius: 22, backgroundColor: '#F5DED7', borderWidth: 1, borderColor: '#EDC9BE', padding: 17, flexDirection: 'row', alignItems: 'center' },
  flameCircle: { width: 50, height: 50, borderRadius: 18, backgroundColor: COLORS.card, alignItems: 'center', justifyContent: 'center' },
  flame: { fontSize: 27 },
  streakCopy: { marginLeft: 13, flex: 1 },
  streakTitle: { color: '#7D3024', fontSize: 18, fontWeight: '800' },
  streakCaption: { color: '#8E574F', fontSize: 13, marginTop: 3 },
});
