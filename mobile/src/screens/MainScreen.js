import { useEffect, useState } from 'react';
import { useWalk } from '../context/WalkContext';
import { useDogProfile } from '../context/DogProfileContext';
import { useAuth } from '../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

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

// Personal goal remains a display-only mock; it does not award walking points.
const mockGoal = { distance: 3.2 };
const DEFAULT_DAILY_GOAL_KM = 4;
const mockStreak = { days: 6 };

// Digits with at most one decimal point.
function sanitizeDecimal(text) {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
}

// 5am-12pm -> morning, 12pm-7pm -> afternoon, 7pm-5am -> night.
function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'GOOD MORNING';
  if (hour >= 12 && hour < 19) return 'GOOD AFTERNOON';
  return 'GOOD NIGHT';
}

// The classic "no profile picture" placeholder — a grey circle with a generic
// head-and-shoulders silhouette, shown until the dog's photo is set.
function DefaultAvatarIcon({ size = 34 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={9} r={4.2} fill="#9AA0A6" />
      <Path d="M4 21c0-4.418 3.582-8 8-8s8 3.582 8 8" fill="#9AA0A6" />
    </Svg>
  );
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
  const { dailyMeters, dailyPoints, pointsBalance: totalPoints, startWalk, isWalking, ready, error } = useWalk();
  const { dog, photoUri } = useDogProfile();
  const { user } = useAuth();
  const storageId = user?.uid || 'guest';
  const goalKey = `vitail:dailyGoalKm:v1:${storageId}`;

  const [dailyGoal, setDailyGoal] = useState(DEFAULT_DAILY_GOAL_KM);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(DEFAULT_DAILY_GOAL_KM));

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(goalKey).then((value) => {
      if (cancelled) return;
      const parsed = value ? Number(value) : DEFAULT_DAILY_GOAL_KM;
      setDailyGoal(Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_DAILY_GOAL_KM);
    });
    return () => {
      cancelled = true;
    };
  }, [goalKey]);

  function startEditingGoal() {
    setGoalDraft(String(dailyGoal));
    setEditingGoal(true);
  }

  function cancelEditingGoal() {
    setEditingGoal(false);
  }

  function saveGoal() {
    const value = Number(goalDraft);
    if (!goalDraft || !Number.isFinite(value) || value <= 0) {
      setEditingGoal(false);
      return;
    }
    setDailyGoal(value);
    setEditingGoal(false);
    AsyncStorage.setItem(goalKey, String(value)).catch(() => {});
  }

  const walkingProgress = dailyMeters / 5000;
  const goalProgress = mockGoal.distance / dailyGoal;
  const distanceRemaining = Math.max(dailyGoal - mockGoal.distance, 0);
  const goalComplete = distanceRemaining === 0;
  const greetingName = user?.displayName;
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
          <Pressable
            style={[styles.avatar, !photoUri && styles.avatarPlaceholder]}
            onPress={() => navigation.navigate('DogProfile')}
            accessibilityRole="button"
            accessibilityLabel="Open dog profile"
          >
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={styles.avatarImage} />
            ) : (
              <DefaultAvatarIcon />
            )}
          </Pressable>
        </View>

        <View style={styles.walkCard}>
          <View style={styles.cardDecorTop} />
          <View style={styles.cardDecorBottom} />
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
              {editingGoal ? (
                <View style={styles.goalEditRow}>
                  <TextInput
                    style={styles.goalInput}
                    value={goalDraft}
                    onChangeText={(v) => setGoalDraft(sanitizeDecimal(v))}
                    keyboardType="decimal-pad"
                    placeholder="4"
                    placeholderTextColor={COLORS.muted}
                    autoFocus
                  />
                  <Text style={styles.goalInputUnit}>km</Text>
                </View>
              ) : (
                <Text style={styles.goalValue}>
                  {mockGoal.distance.toFixed(1)} <Text style={styles.goalTotal}>/ {dailyGoal} km</Text>
                </Text>
              )}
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
          <ProgressBar value={goalProgress} color={goalComplete ? COLORS.moss : COLORS.copper} />
          <Text style={styles.helperText}>Complete your personal goal for +20 pts</Text>
        </View>

        <Pressable style={styles.pointsCard} accessibilityRole="button" onPress={() => navigation.navigate('Points History')}>
          <View>
            <Text style={styles.pointsLabel}>WALKING POINTS</Text>
            <Text style={styles.totalPoints}>{totalPoints.toLocaleString()} pts</Text>
          </View>
          <View style={styles.todayPoints}>
            <Text style={styles.todayPointsValue}>+{dailyPoints}</Text>
            <Text style={styles.todayPointsLabel}>today</Text>
          </View>
        </Pressable>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Today's Progress</Text>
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
            <Text style={[styles.activityPoints, !goalComplete && styles.activityPending]}>
              {goalComplete ? '+20 pts' : 'In progress'}
            </Text>
          </View>
        </View>

        <View style={styles.streakCard}>
          <View style={styles.flameCircle}>
            <Text style={styles.flame}>🔥</Text>
          </View>
          <View style={styles.streakCopy}>
            <Text style={styles.streakTitle}>{mockStreak.days} day streak</Text>
            <Text style={styles.streakCaption}>One more active day for +20 pts!</Text>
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
  avatar: { width: 64, height: 64, borderRadius: 24, marginLeft: 12, backgroundColor: '#E6D6BE', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '3deg' }], overflow: 'hidden' },
  avatarPlaceholder: { backgroundColor: '#E1E1E1' },
  avatarImage: { width: '100%', height: '100%' },
  walkCard: { overflow: 'hidden', backgroundColor: COLORS.card, borderRadius: 28, padding: 22, paddingTop: 24, shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  cardDecorTop: { position: 'absolute', width: 110, height: 110, borderRadius: 55, backgroundColor: '#E8EFEA', right: -38, top: -50 },
  cardDecorBottom: { position: 'absolute', width: 70, height: 70, borderRadius: 28, backgroundColor: '#F6E2DA', left: -40, bottom: 26, transform: [{ rotate: '18deg' }] },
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
  goalEditRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  goalInput: {
    backgroundColor: COLORS.parchment,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.track,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: COLORS.ink,
    width: 80,
  },
  goalInputUnit: { color: COLORS.muted, fontSize: 14, fontWeight: '700' },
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
  pointsLabel: { color: '#BDD0E1', fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  totalPoints: { color: COLORS.white, fontSize: 29, fontWeight: '800', marginTop: 2 },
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
