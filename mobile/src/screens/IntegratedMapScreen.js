import { useCallback, useEffect } from 'react';
import {
  Alert,
  Platform,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import WalkMap from '../components/WalkMap';
import { useWalk } from '../context/WalkContext';
import { useDogProfile } from '../context/DogProfileContext';
import { formatElapsedTime } from '../services/walkMath';
import { WALK_PHASE } from '../services/walkSession';

const COLORS = {
  parchment: '#F0EEE9', blue: '#0F4C81', copper: '#CD533B', ink: '#263238',
  muted: '#687078', card: '#FFFCF7', white: '#FFFFFF', track: '#DDD9D0', green: '#617005',
};

const RING_SIZE = 184;
const STROKE = 12;
const RADIUS = (RING_SIZE - STROKE) / 2 - 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function taskProgress(task) {
  if (task.id === 'steps') return `${Math.min(task.current, task.goal).toLocaleString()} / ${task.goal.toLocaleString()}`;
  if (task.id === 'time') return `${Math.floor(Math.min(task.current, task.goal) / 60)} / ${Math.floor(task.goal / 60)} min`;
  return `${(Math.min(task.current, task.goal) / 1000).toFixed(2)} / ${(task.goal / 1000).toFixed(1)} km`;
}

export default function MapScreen({ navigation }) {
  const { dog } = useDogProfile();
  const { height } = useWindowDimensions();
  const {
    ready, error, saving, session, position, locationStatus, locationSource, pedometerStatus, tasks,
    dailyMeters, dailyPoints, isWalking, locateUser, startWalk, pauseWalk,
    resumeWalk, stopWalk, dismissSummary, dismissError, acceptWebLocation,
    reportWebLocationError,
  } = useWalk();
  const paused = session.phase === WALK_PHASE.PAUSED;
  const mapHeight = Math.min(430, Math.max(300, height * 0.46));

  useEffect(() => {
    navigation.setOptions({ tabBarStyle: isWalking ? { display: 'none' } : undefined });
    return () => navigation.setOptions({ tabBarStyle: undefined });
  }, [isWalking, navigation]);

  useEffect(() => {
    if (ready && !position && !isWalking && session.phase === WALK_PHASE.IDLE) locateUser();
  }, [isWalking, locateUser, position, ready, session.phase]);

  const requestStop = useCallback(() => {
    if (saving) return;
    if (Platform.OS === 'web') {
      if (window.confirm('End this walk?\nYour walking data will be saved.')) {
        stopWalk();
      }
      return;
    }

    Alert.alert(
        'End this walk?',
        'Your real walking data will be saved before the summary is shown.',
        [
          { text: 'Keep Walking', style: 'cancel' },
          { text: 'End Walk', style: 'destructive', onPress: stopWalk },
        ],
    );
  }, [saving, stopWalk]);

  const finishSummary = () => {
    dismissSummary();
    navigation.navigate('Rewards');
  };

  if (isWalking) {
    return (
      <SafeAreaView style={styles.activeSafeArea}>
        <View style={styles.activeHeader}>
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>{paused ? 'WALK PAUSED' : 'LIVE WALK'}</Text>
            <Text style={styles.activeTitle}>Walking with {dog.name}</Text>
          </View>
          <Pressable disabled={saving} onPress={requestStop} style={styles.headerEndButton} accessibilityRole="button">
            <Text style={styles.headerEndText}>{saving ? 'Saving…' : 'End'}</Text>
          </Pressable>
        </View>

        <WalkMap
          active
          paused={paused}
          height={mapHeight}
          position={position}
          path={session.path}
          webGeolocation={locationSource === 'webview'}
          onWebPosition={acceptWebLocation}
          onWebLocationError={reportWebLocationError}
        />

        <ScrollView contentContainerStyle={styles.activeContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.routeCard, paused && styles.routeCardPaused]}>
            <Text style={styles.routeIcon}>{paused ? 'Ⅱ' : '➤'}</Text>
            <View style={styles.routeCopy}>
              <Text style={styles.routeTitle}>{paused ? 'Walk paused' : 'Route tracking active'}</Text>
              <Text style={styles.routeCaption}>
                {paused
                  ? 'Resume when you are ready.'
                  : locationStatus === 'live'
                    ? `Following your live GPS position${locationSource === 'webview' ? ' (Huawei fallback)' : ''}.`
                    : locationStatus === 'error'
                      ? 'GPS unavailable. Check location permission and device location services.'
                      : 'Finding an accurate GPS position…'}
              </Text>
            </View>
            <Text style={styles.liveBadge}>{paused ? 'PAUSED' : 'LIVE'}</Text>
          </View>

          <View style={styles.liveStats}>
            <LiveStat value={session.steps.toLocaleString()} label="STEPS" />
            <View style={styles.statDivider} />
            <LiveStat value={formatElapsedTime(session.seconds)} label="TIME" />
            <View style={styles.statDivider} />
            <LiveStat value={(session.meters / 1000).toFixed(2)} label="KM" />
          </View>

          <Text style={styles.sensorText}>GPS: {locationStatus.toUpperCase()} · STEPS: {pedometerStatus.toUpperCase()}</Text>
          {error ? (
            <View style={styles.errorCard} accessibilityRole="alert">
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            disabled={saving}
            onPress={paused ? resumeWalk : pauseWalk}
            style={({ pressed }) => [styles.pauseButton, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.pauseIcon}>{paused ? '▶' : 'Ⅱ'}</Text>
            <Text style={styles.pauseText}>{paused ? 'Resume Walk' : 'Pause Walk'}</Text>
          </Pressable>

          <View style={styles.tasksCard}>
            <Text style={styles.tasksTitle}>Walk Tasks</Text>
            {tasks.map((task, index) => (
              <View key={task.id} style={[styles.taskRow, index > 0 && styles.taskBorder]}>
                <View style={[styles.taskCheck, task.complete && styles.taskCheckDone]}>
                  <Text style={[styles.taskNumber, task.complete && styles.taskNumberDone]}>{task.complete ? '✓' : index + 1}</Text>
                </View>
                <View style={styles.taskCopy}>
                  <Text style={[styles.taskLabel, task.complete && styles.taskLabelDone]}>{task.label}</Text>
                  <Text style={styles.taskProgress}>{taskProgress(task)}</Text>
                </View>
              </View>
            ))}
          </View>

          <Pressable disabled={saving} onPress={requestStop} style={({ pressed }) => [styles.stopButton, pressed && styles.pressed]}>
            <Text style={styles.stopText}>{saving ? 'Saving walk…' : '■  End Walk'}</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const progress = Math.min(dailyMeters / 5000, 1);
  const percent = Math.round(progress * 100);
  const dashoffset = CIRCUMFERENCE * (1 - progress);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Track your walk</Text>
          <View style={styles.avatar}><Text style={styles.avatarFace}>🐶</Text></View>
        </View>

        <WalkMap
          position={position}
          path={session.path}
          webGeolocation={locationSource === 'webview'}
          onWebPosition={acceptWebLocation}
          onWebLocationError={reportWebLocationError}
        />

        {error ? (
          <View style={styles.errorCard} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
            <View style={styles.errorActions}>
              <Pressable onPress={locateUser}><Text style={styles.errorAction}>Try location again</Text></Pressable>
              <Pressable onPress={dismissError}><Text style={styles.errorDismiss}>Dismiss</Text></Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.trackerCard}>
          <View style={styles.ringWrap}>
            <Svg style={StyleSheet.absoluteFill} width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
              <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RADIUS} stroke={COLORS.track} strokeWidth={STROKE} fill="none" />
              <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RADIUS} stroke={COLORS.blue} strokeWidth={STROKE} fill="none" strokeDasharray={CIRCUMFERENCE} strokeDashoffset={dashoffset} strokeLinecap="round" transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`} />
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={styles.ringPercent}>{percent}%</Text>
              <Text style={styles.ringLabel}>OF DAILY CAP</Text>
            </View>
          </View>
          <Text style={styles.ringSub}>{(dailyMeters / 1000).toFixed(2)} / 5.00 km today</Text>
          <View style={styles.statsRow}>
            <IdleStat value={(dailyMeters / 1000).toFixed(2)} label="KM TODAY" accent />
            <IdleStat value={dailyPoints} label="PTS TODAY" />
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}
          disabled={!ready}
          onPress={startWalk}
          accessibilityRole="button"
        >
          <Text style={styles.startButtonText}>{ready ? '🐾  Start Walk' : 'Loading Walks…'}</Text>
        </Pressable>
      </ScrollView>

      <SummaryModal visible={session.phase === WALK_PHASE.SUMMARY} summary={session.summary} onDone={finishSummary} />
    </SafeAreaView>
  );
}

function LiveStat({ value, label }) {
  return <View style={styles.liveStat}><Text style={styles.liveStatValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text><Text style={styles.liveStatLabel}>{label}</Text></View>;
}

function IdleStat({ value, label, accent = false }) {
  return <View style={styles.idleStat}><Text style={[styles.idleStatValue, accent && styles.accent]}>{value}</Text><Text style={styles.idleStatLabel}>{label}</Text></View>;
}

function SummaryModal({ visible, summary, onDone }) {
  if (!summary) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDone}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalIcon}>🐾</Text>
          <Text style={styles.modalTitle}>Walk complete</Text>
          <Text style={styles.modalCaption}>{summary.completedTasks} of {summary.totalTasks} tasks completed</Text>
          <View style={styles.summaryRow}>
            <IdleStat value={(summary.meters / 1000).toFixed(2)} label="KM" accent />
            <IdleStat value={summary.steps.toLocaleString()} label="STEPS" />
            <IdleStat value={summary.formattedTime} label="TIME" />
          </View>
          <Text style={styles.pointsEarned}>+{summary.pointsEarned} walking points</Text>
          <Pressable onPress={onDone} style={styles.doneButton}><Text style={styles.doneText}>Continue to Rewards</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 20, gap: 18, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  avatar: { width: 56, height: 56, borderRadius: 22, marginLeft: 12, backgroundColor: '#E6D6BE', alignItems: 'center', justifyContent: 'center' },
  avatarFace: { fontSize: 32 },
  errorCard: { padding: 14, gap: 10, borderRadius: 16, backgroundColor: '#F7E4DE' },
  errorText: { color: COLORS.ink, fontSize: 13, lineHeight: 18 },
  errorActions: { flexDirection: 'row', gap: 20 },
  errorAction: { color: COLORS.blue, fontWeight: '800' },
  errorDismiss: { color: COLORS.muted, fontWeight: '700' },
  trackerCard: { backgroundColor: COLORS.white, borderRadius: 22, paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', elevation: 3 },
  ringWrap: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  ringCenter: { width: 118, height: 118, alignItems: 'center', justifyContent: 'center' },
  ringPercent: { color: COLORS.ink, fontSize: 34, lineHeight: 40, fontWeight: '800' },
  ringLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginTop: 4 },
  ringSub: { color: COLORS.blue, fontSize: 14, fontWeight: '700', marginBottom: 20 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' },
  idleStat: { flex: 1, alignItems: 'center' },
  idleStatValue: { color: COLORS.ink, fontSize: 25, fontWeight: '800' },
  idleStatLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: 4 },
  accent: { color: COLORS.blue },
  startButton: { minHeight: 58, borderRadius: 20, backgroundColor: COLORS.blue, alignItems: 'center', justifyContent: 'center', elevation: 4 },
  startButtonText: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },

  activeSafeArea: { flex: 1, backgroundColor: COLORS.parchment },
  activeHeader: { minHeight: 72, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 10, backgroundColor: COLORS.card, borderBottomWidth: 1, borderBottomColor: '#E2DED5' },
  headerCopy: { flex: 1 },
  eyebrow: { color: COLORS.copper, fontSize: 11, fontWeight: '900', letterSpacing: 1.3 },
  activeTitle: { color: COLORS.ink, fontSize: 22, fontWeight: '800', marginTop: 2 },
  headerEndButton: { minWidth: 64, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#F7E4DE' },
  headerEndText: { color: COLORS.copper, fontWeight: '800' },
  activeContent: { padding: 16, gap: 13, paddingBottom: 32 },
  routeCard: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 20, backgroundColor: COLORS.blue },
  routeCardPaused: { backgroundColor: COLORS.muted },
  routeIcon: { width: 42, color: COLORS.white, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  routeCopy: { flex: 1, marginLeft: 8 },
  routeTitle: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
  routeCaption: { color: '#D7E4EF', fontSize: 12, marginTop: 3 },
  liveBadge: { color: COLORS.white, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  liveStats: { minHeight: 94, flexDirection: 'row', alignItems: 'center', borderRadius: 20, backgroundColor: COLORS.card, paddingHorizontal: 10 },
  liveStat: { flex: 1, alignItems: 'center' },
  liveStatValue: { color: COLORS.ink, fontSize: 24, fontWeight: '800', maxWidth: 100 },
  liveStatLabel: { color: COLORS.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1, marginTop: 3 },
  statDivider: { width: 1, height: 42, backgroundColor: '#E2DED5' },
  sensorText: { color: COLORS.muted, fontSize: 11, textAlign: 'center', fontWeight: '700' },
  pauseButton: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderWidth: 1, borderColor: COLORS.blue, borderRadius: 18, backgroundColor: COLORS.card },
  pauseIcon: { color: COLORS.blue, fontSize: 17, fontWeight: '900' },
  pauseText: { color: COLORS.blue, fontSize: 16, fontWeight: '800' },
  tasksCard: { borderRadius: 20, padding: 17, backgroundColor: COLORS.card },
  tasksTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', marginBottom: 5 },
  taskRow: { minHeight: 65, flexDirection: 'row', alignItems: 'center' },
  taskBorder: { borderTopWidth: 1, borderTopColor: '#E8E3DA' },
  taskCheck: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DDEAF3' },
  taskCheckDone: { backgroundColor: '#E6EBCB' },
  taskNumber: { color: COLORS.blue, fontWeight: '900' },
  taskNumberDone: { color: COLORS.green },
  taskCopy: { flex: 1, marginLeft: 12 },
  taskLabel: { color: COLORS.ink, fontSize: 14, fontWeight: '700' },
  taskLabelDone: { color: COLORS.green },
  taskProgress: { color: COLORS.muted, fontSize: 12, marginTop: 3 },
  stopButton: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: COLORS.copper },
  stopText: { color: COLORS.white, fontSize: 17, fontWeight: '800' },

  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(38,50,56,0.55)' },
  modalCard: { width: '100%', maxWidth: 420, alignItems: 'center', borderRadius: 26, padding: 24, backgroundColor: COLORS.card },
  modalIcon: { fontSize: 36 },
  modalTitle: { color: COLORS.ink, fontSize: 26, fontWeight: '800', marginTop: 8 },
  modalCaption: { color: COLORS.muted, fontSize: 14, marginTop: 5 },
  summaryRow: { width: '100%', flexDirection: 'row', marginTop: 24 },
  pointsEarned: { color: COLORS.green, fontSize: 16, fontWeight: '800', marginTop: 22 },
  doneButton: { width: '100%', minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: COLORS.blue, marginTop: 18 },
  doneText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
});
