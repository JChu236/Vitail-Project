import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { formatElapsedTime } from '../walkDomain';
import {
  WALK_COLORS,
  WALK_MAP_LAYOUT,
  WALK_RADIUS,
  WALK_SPACING,
} from '../theme/walkTheme';
import MapViewContainer from './MapViewContainer';

function KeepAwakeController() {
  useKeepAwake('active-dog-walk');
  return null;
}

function formatTaskProgress(task) {
  if (task.id === 'steps') {
    return `${Math.min(task.current, task.goal).toLocaleString()} / ${task.goal.toLocaleString()}`;
  }

  if (task.id === 'duration') {
    return `${Math.min(Math.floor(task.current / 60), Math.floor(task.goal / 60))} / ${Math.floor(task.goal / 60)} min`;
  }

  return `${(Math.min(task.current, task.goal) / 1000).toFixed(2)} / ${(task.goal / 1000).toFixed(2)} km`;
}

export default function ActiveWalkView({
  dogName,
  state,
  elapsedSeconds,
  tasks,
  pedometerStatus,
  locationStatus,
  error,
  onPause,
  onResume,
  onEnd,
}) {
  const { height: screenHeight } = useWindowDimensions();
  const preferredHeight = screenHeight * WALK_MAP_LAYOUT.activeHeightRatio;
  const compactMaximum = screenHeight < WALK_MAP_LAYOUT.compactScreenHeight ? 275 : 380;
  const mapHeight = Math.min(
    Math.max(preferredHeight, WALK_MAP_LAYOUT.activeMinimumHeight),
    compactMaximum,
    WALK_MAP_LAYOUT.activeMaximumHeight,
  );
  const isPaused = state.phase === 'paused';
  const isDemo = false;
  const gpsActive = locationStatus === 'walking';
  const currentPosition = state.position || state.path[state.path.length - 1] || null;

  return (
    <SafeAreaView style={styles.safeArea}>
      {!isPaused && <KeepAwakeController />}

      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>{isDemo ? 'DEMO WALK' : 'LIVE WALK'}</Text>
          <Text style={styles.title}>Walking with {dogName}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.endHeaderButton, pressed && styles.pressed]}
          onPress={onEnd}
          accessibilityRole="button"
          accessibilityLabel="End walk"
        >
          <Text style={styles.endHeaderText}>End</Text>
        </Pressable>
      </View>

      <MapViewContainer
        expanded
        height={mapHeight}
        currentPosition={currentPosition}
        path={state.path}
        mode={isPaused ? 'PAUSED' : state.mode}
      />

      <ScrollView
        style={styles.panel}
        contentContainerStyle={styles.panelContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.navigationCard, isPaused && styles.navigationCardPaused]}>
          <View style={styles.navigationIcon}>
            <MaterialCommunityIcons
              name={isPaused ? 'pause' : 'navigation-variant'}
              size={28}
              color={WALK_COLORS.primary}
            />
          </View>
          <View style={styles.navigationCopy}>
            <Text style={styles.navigationTitle}>
              {isPaused ? 'Walk paused' : 'Continue walking'}
            </Text>
            <Text style={styles.navigationCaption}>
              {isPaused ? 'Location tracking and timer are paused' : isDemo
                ? 'Simulated route for demonstration'
                : gpsActive
                  ? 'GPS route tracking is active'
                  : 'Waiting for an accurate GPS location; timer is running'}
            </Text>
          </View>
          <View style={[styles.modePill, isDemo && styles.demoPill]}>
            <View style={[styles.modeDot, isPaused && styles.pausedDot]} />
            <Text style={styles.modePillText}>{isPaused ? 'PAUSED' : isDemo ? 'DEMO' : 'LIVE'}</Text>
          </View>
        </View>

        <View style={styles.statsCard}>
          <LiveStat value={state.steps.toLocaleString()} label="STEPS" />
          <View style={styles.statDivider} />
          <LiveStat value={formatElapsedTime(elapsedSeconds)} label="TIME" />
          <View style={styles.statDivider} />
          <LiveStat value={(state.distanceMeters / 1000).toFixed(2)} label="KM" />
        </View>

        <Text style={styles.sensorStatus}>
          Steps: {isDemo ? 'DEMO' : pedometerStatus} · GPS: {isDemo ? 'DEMO' : locationStatus}
        </Text>
        {!!error && <Text accessibilityRole="alert" style={styles.sensorStatus}>{error}</Text>}

        <View style={styles.actionsRow}>
          <Pressable
            style={({ pressed }) => [styles.pauseButton, pressed && styles.pressed]}
            onPress={isPaused ? onResume : onPause}
            accessibilityRole="button"
            accessibilityLabel={isPaused ? 'Resume walk' : 'Pause walk'}
          >
            <MaterialCommunityIcons
              name={isPaused ? 'play' : 'pause'}
              size={22}
              color={WALK_COLORS.primary}
            />
            <Text style={styles.pauseButtonText}>{isPaused ? 'Resume Walk' : 'Stop Walk'}</Text>
          </Pressable>
        </View>

        <View style={styles.tasksCard}>
          <Text style={styles.tasksTitle}>Walk Tasks</Text>
          {tasks.map((task, index) => (
            <View key={task.id} style={[styles.taskRow, index > 0 && styles.taskBorder]}>
              <View style={[styles.taskCheck, task.complete && styles.taskCheckComplete]}>
                {task.complete ? (
                  <MaterialCommunityIcons
                    name="check"
                    size={18}
                    color={WALK_COLORS.success}
                  />
                ) : (
                  <Text style={styles.taskNumber}>{index + 1}</Text>
                )}
              </View>
              <Text style={[styles.taskLabel, task.complete && styles.taskLabelComplete]}>
                {task.label}
              </Text>
              <Text style={styles.taskProgress}>{formatTaskProgress(task)}</Text>
            </View>
          ))}
        </View>

        <Pressable
          style={({ pressed }) => [styles.stopButton, pressed && styles.pressed]}
          onPress={onEnd}
          accessibilityRole="button"
          accessibilityLabel="End walk"
        >
          <MaterialCommunityIcons name="stop" size={22} color={WALK_COLORS.surfaceStrong} />
          <Text style={styles.stopButtonText}>End Walk</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function LiveStat({ value, label }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: WALK_COLORS.background },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: WALK_COLORS.border,
    backgroundColor: WALK_COLORS.surface,
  },
  headerCopy: { flex: 1 },
  eyebrow: { color: WALK_COLORS.accent, fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  title: { color: WALK_COLORS.text, fontSize: 22, fontWeight: '800', marginTop: 2 },
  endHeaderButton: {
    minWidth: 62,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
    borderRadius: WALK_RADIUS.md,
    backgroundColor: WALK_COLORS.dangerSurface,
  },
  endHeaderText: { color: WALK_COLORS.danger, fontSize: 15, fontWeight: '800' },
  panel: { flex: 1, backgroundColor: WALK_COLORS.background },
  panelContent: { padding: WALK_SPACING.lg, gap: 13, paddingBottom: 32 },
  navigationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: WALK_RADIUS.xl,
    backgroundColor: WALK_COLORS.primary,
  },
  navigationCardPaused: { backgroundColor: WALK_COLORS.textMuted },
  navigationIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderRadius: WALK_RADIUS.md,
    backgroundColor: WALK_COLORS.surfaceStrong,
  },
  navigationCopy: { flex: 1 },
  navigationTitle: { color: WALK_COLORS.surfaceStrong, fontSize: 17, fontWeight: '800' },
  navigationCaption: { color: WALK_COLORS.primarySoft, fontSize: 12, marginTop: 3 },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: WALK_RADIUS.sm,
    backgroundColor: WALK_COLORS.primaryMuted,
  },
  demoPill: { backgroundColor: WALK_COLORS.accent },
  modeDot: { width: 7, height: 7, marginRight: 5, borderRadius: 4, backgroundColor: WALK_COLORS.live },
  pausedDot: { backgroundColor: WALK_COLORS.track },
  modePillText: { color: WALK_COLORS.surfaceStrong, fontSize: 10, fontWeight: '900', letterSpacing: 0.7 },
  statsCard: {
    minHeight: 90,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: WALK_RADIUS.xl,
    backgroundColor: WALK_COLORS.surface,
    shadowColor: WALK_COLORS.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { maxWidth: '100%', color: WALK_COLORS.text, fontSize: 22, fontWeight: '800' },
  statLabel: { color: WALK_COLORS.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1, marginTop: 4 },
  statDivider: { width: 1, height: 42, backgroundColor: WALK_COLORS.border },
  sensorStatus: { color: WALK_COLORS.textMuted, fontSize: 11, textAlign: 'center', marginTop: -4 },
  actionsRow: { flexDirection: 'row', justifyContent: 'center' },
  pauseButton: {
    minWidth: 150,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: WALK_COLORS.primary,
    borderRadius: WALK_RADIUS.lg,
    backgroundColor: WALK_COLORS.surface,
  },
  pauseButtonText: { color: WALK_COLORS.primary, fontSize: 15, fontWeight: '800' },
  tasksCard: { padding: 17, borderRadius: WALK_RADIUS.xl, backgroundColor: WALK_COLORS.surface },
  tasksTitle: { color: WALK_COLORS.text, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  taskRow: { minHeight: 57, flexDirection: 'row', alignItems: 'center' },
  taskBorder: { borderTopWidth: 1, borderTopColor: WALK_COLORS.borderSubtle },
  taskCheck: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
    borderRadius: WALK_RADIUS.sm,
    backgroundColor: WALK_COLORS.neutralSurface,
  },
  taskCheckComplete: { backgroundColor: WALK_COLORS.successSurface },
  taskNumber: { color: WALK_COLORS.textMuted, fontSize: 12, fontWeight: '900' },
  taskLabel: { flex: 1, color: WALK_COLORS.text, fontSize: 14, fontWeight: '700' },
  taskLabelComplete: { color: WALK_COLORS.success },
  taskProgress: { maxWidth: 110, color: WALK_COLORS.textMuted, fontSize: 11, fontWeight: '700', textAlign: 'right' },
  stopButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: WALK_RADIUS.lg,
    backgroundColor: WALK_COLORS.accent,
    shadowColor: WALK_COLORS.accent,
    shadowOpacity: 0.18,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  stopButtonText: { color: WALK_COLORS.surfaceStrong, fontSize: 17, fontWeight: '800' },
  pressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
});
