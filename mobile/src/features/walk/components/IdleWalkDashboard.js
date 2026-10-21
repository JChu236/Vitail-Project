import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { calculateProgress } from '../walkDomain';
import { WALK_COLORS, WALK_RADIUS, WALK_SPACING } from '../theme/walkTheme';
import MapViewContainer from './MapViewContainer';
import DogAvatarButton from '../../../components/DogAvatarButton';

const RING_SIZE = 184;
const RING_STROKE = 12;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2 - 4;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function IdleWalkDashboard({
  dogName,
  todayStats,
  goalKm,
  isInitializing,
  error,
  onStart,
  onStartDemo,
  onDismissError,
}) {
  const progress = calculateProgress(todayStats.distanceKm, goalKm);
  const percent = Math.round(progress * 100);
  const remaining = Math.max(0, goalKm - todayStats.distanceKm);
  const dashOffset = Math.max(0, RING_CIRCUMFERENCE * (1 - progress));

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Tracking {dogName}'s walk</Text>
          <DogAvatarButton />
        </View>

        <MapViewContainer mode="IDLE" />

        {!!error && onStartDemo && (
          <View style={styles.errorCard} accessibilityRole="alert">
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={24}
              color={WALK_COLORS.danger}
            />
            <View style={styles.errorCopy}>
              <Text style={styles.errorTitle}>Live tracking unavailable</Text>
              <Text style={styles.errorMessage}>{error}</Text>
            </View>
            <Pressable
              onPress={onDismissError}
              accessibilityRole="button"
              accessibilityLabel="Dismiss tracking error"
              hitSlop={10}
            >
              <MaterialCommunityIcons name="close" size={22} color={WALK_COLORS.textMuted} />
            </Pressable>
          </View>
        )}

        <View style={styles.trackerCard}>
          <View style={styles.ringWrap}>
            <Svg
              style={StyleSheet.absoluteFill}
              width={RING_SIZE}
              height={RING_SIZE}
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            >
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={WALK_COLORS.track}
                strokeWidth={RING_STROKE}
                fill="none"
              />
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={WALK_COLORS.primary}
                strokeWidth={RING_STROKE}
                fill="none"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
              />
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={styles.ringPercent} allowFontScaling={false}>{percent}%</Text>
              <Text style={styles.ringLabel} allowFontScaling={false}>OF GOAL</Text>
            </View>
          </View>

          <Text style={styles.ringSub}>
            {todayStats.distanceKm.toFixed(2)} / {goalKm.toFixed(1)} km
          </Text>

          <View style={styles.statsRow}>
            <Stat value={todayStats.distanceKm.toFixed(2)} label="KM" accent />
            <Stat value={todayStats.minutes} label="MIN" />
            <Stat value={todayStats.points} label="PTS" />
          </View>
        </View>

        <Text style={styles.caption}>
          {remaining.toFixed(2)} km to go to reach your {goalKm.toFixed(1)} km goal.
        </Text>

        <Pressable
          style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}
          onPress={onStart}
          disabled={isInitializing}
          accessibilityRole="button"
          accessibilityLabel="Start walk"
          accessibilityState={{ busy: isInitializing, disabled: isInitializing }}
        >
          {isInitializing ? (
            <ActivityIndicator color={WALK_COLORS.surfaceStrong} />
          ) : (
            <MaterialCommunityIcons name="paw" size={22} color={WALK_COLORS.surfaceStrong} />
          )}
          <Text style={styles.startButtonText}>
            {isInitializing ? 'Preparing sensors…' : 'Start Walk'}
          </Text>
        </Pressable>

        {!!error && (
          <Pressable
            style={({ pressed }) => [styles.demoButton, pressed && styles.pressed]}
            onPress={onStartDemo}
            accessibilityRole="button"
            accessibilityLabel="Start walk in demo mode"
          >
            <MaterialCommunityIcons name="play-circle-outline" size={22} color={WALK_COLORS.primary} />
            <Text style={styles.demoButtonText}>Use Demo Mode</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ value, label, accent = false }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, accent && styles.statValueAccent]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: WALK_COLORS.background },
  content: { padding: WALK_SPACING.xl, gap: 18, paddingBottom: 34 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, color: WALK_COLORS.text, fontSize: 26, fontWeight: '800' },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: WALK_RADIUS.lg,
    backgroundColor: WALK_COLORS.dangerSurface,
  },
  errorCopy: { flex: 1 },
  errorTitle: { color: WALK_COLORS.danger, fontSize: 14, fontWeight: '800' },
  errorMessage: { color: WALK_COLORS.text, fontSize: 12, lineHeight: 17, marginTop: 3 },
  trackerCard: {
    alignItems: 'center',
    paddingVertical: WALK_SPACING.xxl,
    paddingHorizontal: WALK_SPACING.xl,
    borderRadius: WALK_RADIUS.xl,
    backgroundColor: WALK_COLORS.surfaceStrong,
    shadowColor: WALK_COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  ringCenter: { width: 118, height: 118, alignItems: 'center', justifyContent: 'center' },
  ringPercent: { color: WALK_COLORS.text, fontSize: 34, lineHeight: 40, fontWeight: '800' },
  ringLabel: {
    color: WALK_COLORS.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 4,
  },
  ringSub: { color: WALK_COLORS.primary, fontSize: 14, fontWeight: '700', marginBottom: 20 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' },
  stat: { alignItems: 'center' },
  statValue: { color: WALK_COLORS.text, fontSize: 26, fontWeight: '800' },
  statValueAccent: { color: WALK_COLORS.primary },
  statLabel: {
    color: WALK_COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 4,
  },
  caption: { color: WALK_COLORS.textMuted, fontSize: 14, textAlign: 'center' },
  startButton: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: WALK_RADIUS.xl,
    backgroundColor: WALK_COLORS.primary,
    shadowColor: WALK_COLORS.primary,
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  startButtonText: { color: WALK_COLORS.surfaceStrong, fontSize: 18, fontWeight: '800' },
  demoButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: WALK_COLORS.primary,
    borderRadius: WALK_RADIUS.lg,
    backgroundColor: WALK_COLORS.surface,
  },
  demoButtonText: { color: WALK_COLORS.primary, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
});
