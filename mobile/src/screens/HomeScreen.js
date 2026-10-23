import { useEffect, useMemo, useRef, useState } from 'react';
import { useWalk } from '../context/WalkContext';
import { useDogProfile } from '../context/DogProfileContext';
import { useRewards } from '../context/RewardContext';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import DailyGoalSlider from '../components/DailyGoalSlider';
import DogAvatarButton from '../components/DogAvatarButton';
import { Ionicons } from '@expo/vector-icons';
import { nameFontSize } from '../services/names';
import { COLORS } from '../theme/colors';
import { suggestWalkGoal, suggestWalkGoalRange } from '../services/walkGoal';

// Only claim "saved to your account" once Firestore has confirmed the upload.
const SYNC_MESSAGES = {
  pending: 'Saving to your account…',
  syncing: 'Saving to your account…',
  synced: 'Saved to your account.',
  error: 'Can’t reach the cloud. Walks are saved on this device and will upload automatically.',
};

function ProgressBar({ value, color = COLORS.primary }) {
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

function greetingSize(name) {
  const fontSize = nameFontSize(name, 28, 10, 18);
  return { fontSize, lineHeight: Math.round(fontSize * 1.22) };
}

export default function HomeScreen({ navigation }) {
  const {
    dailyMeters,
    dailyPoints,
    startWalk,
    isWalking,
    ready,
    error,
    streak,
    todayActive,
    dailyGoalKm: dailyGoal,
    setDailyGoalKm,
    goalLocked,
    syncStatus,
    syncNow,
    dailyActivityPoints,
    dailyVerificationPoints,
    dailyGoalPoints,
    dailyCheckInPoints,
    dailyStreakBonusPoints,
    streakMessage,
    checkins,
  } = useWalk();
  const pendingCheckins = checkins.filter((c) => c.status === 'pending').length;
  const { dog } = useDogProfile();
  const { balance, heldPoints } = useRewards();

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
  const suggestion = useMemo(
    () => suggestWalkGoal(goalTraits),
    [dog.breedId, dog.isBrachycephalic, dog.ageMonths, dog.weightKg, dog.exerciseLevel],
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const goalRange = useMemo(
    () => suggestWalkGoalRange(goalTraits),
    [dog.breedId, dog.isBrachycephalic, dog.ageMonths, dog.weightKg, dog.exerciseLevel],
  );

  // Tapping the lock (or edit, if it just got locked) explains why it can't change.
  const [goalLockedNote, setGoalLockedNote] = useState(false);
  const lockedNoteTimer = useRef(null);
  function showGoalLockedNote() {
    setGoalLockedNote(true);
    clearTimeout(lockedNoteTimer.current);
    lockedNoteTimer.current = setTimeout(() => setGoalLockedNote(false), 5000);
  }
  useEffect(() => () => clearTimeout(lockedNoteTimer.current), []);

  function startEditingGoal() {
    if (goalLocked) {
      showGoalLockedNote();
      return;
    }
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
  // The goal card stops counting at the goal (Today's Walk shows the full distance).
  const goalKmShown = Math.min(walkedKm, dailyGoal);
  const goalProgress = walkedKm / dailyGoal;
  const distanceRemaining = Math.max(dailyGoal - walkedKm, 0);
  const goalComplete = todayActive;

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

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.goalInfo}>
              <Text style={styles.sectionTitle}>Daily Goal</Text>
              {!editingGoal ? (
                <Text style={styles.goalValue}>
                  {goalKmShown.toFixed(1)} <Text style={styles.goalTotal}>/ {dailyGoal} km</Text>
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
                {/* Met today: the goal is locked until tomorrow. */}
                {goalLocked ? (
                  <Pressable
                    onPress={showGoalLockedNote}
                    style={({ pressed }) => [styles.editPill, styles.lockedPill, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel="Daily goal locked until tomorrow"
                  >
                    <Ionicons name="lock-closed" size={14} color={COLORS.successText} />
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={startEditingGoal}
                    style={({ pressed }) => [styles.editPill, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel="Edit daily goal"
                  >
                    <Ionicons name="pencil" size={15} color={COLORS.primary} />
                  </Pressable>
                )}
                <View style={[styles.goalBadge, goalComplete && styles.goalBadgeComplete]}>
                  {goalComplete ? <Ionicons name="checkmark" size={14} color={COLORS.successText} /> : null}
                  <Text style={[styles.goalBadgeText, goalComplete && styles.goalBadgeTextComplete]}>
                    {goalComplete ? 'Complete' : `${Math.round(distanceRemaining * 1000)} m to go`}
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
              <ProgressBar value={goalProgress} color={goalComplete ? COLORS.success : COLORS.primary} />
              <Text style={styles.helperText}>
                {goalLocked
                  ? 'Goal met: +20 pts. You can change your goal again tomorrow.'
                  : 'Hit your goal for +20 pts'}
              </Text>
              {goalLockedNote ? (
                <View style={styles.lockedNote} accessibilityRole="alert" accessibilityLiveRegion="polite">
                  <Ionicons name="lock-closed" size={16} color={COLORS.secondary} />
                  <Text style={styles.lockedNoteText}>
                    You've hit today's goal, so it's locked for the rest of the day. You can change it again tomorrow.
                  </Text>
                </View>
              ) : null}
            </>
          )}
        </View>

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

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Today's Progress</Text>
          <Text style={styles.helperText}>Daily Activity: {dailyActivityPoints} / 72 pts</Text>
          {dailyVerificationPoints > 0 ? (
            <Text style={styles.helperText}>Verification rewards: +{dailyVerificationPoints} pts (separate)</Text>
          ) : null}
          {dailyStreakBonusPoints > 0 ? (
            <Text style={styles.helperText}>Streak bonus: +{dailyStreakBonusPoints} pts (separate)</Text>
          ) : null}
          <View style={styles.activityRow}>
            <View style={[styles.activityIcon, styles.activityIconPrimary]}>
              <Ionicons name="paw" size={20} color={COLORS.primary} />
            </View>
            <View style={styles.activityCopy}>
              <Text style={styles.activityTitle}>Walking</Text>
              <Text style={styles.activityCaption}>{Math.floor(dailyMeters).toLocaleString()} m recorded</Text>
            </View>
            <Text style={styles.activityPoints}>{dailyPoints} / 40 pts</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.activityRow}>
            <View style={[styles.activityIcon, styles.activityIconPrimary]}>
              <Ionicons name="flag" size={20} color={COLORS.primary} />
            </View>
            <View style={styles.activityCopy}>
              <Text style={styles.activityTitle}>Daily Goal</Text>
              <Text style={styles.activityCaption}>
                {goalComplete
                  ? 'Goal complete'
                  : `${walkedKm.toFixed(2)} / ${Number(dailyGoal.toFixed(2))} km · +20 pts when done`}
              </Text>
            </View>
            <Text style={[styles.activityPoints, !dailyGoalPoints && styles.activityPending]}>
              {dailyGoalPoints ? '+20 pts' : `${Math.min(100, Math.round(goalProgress * 100))}%`}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.activityRow}>
            <View style={[styles.activityIcon, styles.activityIconSecondary]}>
              <Ionicons name="location" size={20} color={COLORS.secondary} />
            </View>
            <View style={styles.activityCopy}>
              <Text style={styles.activityTitle}>Venue Check-in</Text>
              <Text style={styles.activityCaption}>Verified geofence · once per day</Text>
            </View>
            <Text style={styles.activityPoints}>{dailyCheckInPoints} / 12 pts</Text>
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
  progressTrack: { height: 10, borderRadius: 10, backgroundColor: COLORS.track, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 10 },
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
  sectionCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 19 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 13 },
  sectionTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  goalInfo: { flex: 1 },
  goalValue: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginTop: 3 },
  goalTotal: { color: COLORS.muted, fontSize: 15, fontWeight: '600' },
  goalHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalBadge: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  goalBadgeComplete: { backgroundColor: COLORS.successSoft },
  goalBadgeText: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  goalBadgeTextComplete: { color: COLORS.successText },
  goalSliderWrap: { marginTop: 4, marginBottom: 2 },
  editPill: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedPill: { backgroundColor: COLORS.successSoft },
  lockedNote: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginTop: 10,
    backgroundColor: COLORS.secondarySoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  lockedNoteText: { flex: 1, color: COLORS.ink, fontSize: 13, lineHeight: 18 },
  editActions: { flexDirection: 'row', gap: 8 },
  ghostBtn: { borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: COLORS.sand },
  ghostBtnText: { color: COLORS.muted, fontSize: 13, fontWeight: '800' },
  primaryBtn: { borderRadius: 16, paddingHorizontal: 15, paddingVertical: 7, backgroundColor: COLORS.primary },
  primaryBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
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
  activityRow: { flexDirection: 'row', alignItems: 'center', marginTop: 15 },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  activityIconPrimary: { backgroundColor: COLORS.primarySoft },
  activityIconSecondary: { backgroundColor: COLORS.secondarySoft },
  activityCopy: { flex: 1 },
  activityTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  activityCaption: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  activityPoints: { color: COLORS.secondary, fontSize: 13, fontWeight: '800' },
  activityPending: { color: COLORS.primary },
  divider: { height: 1, backgroundColor: COLORS.divider, marginTop: 15, marginLeft: 51 },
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
