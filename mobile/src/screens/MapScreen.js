import { useEffect, useRef, useState } from 'react';
import { useWalk, useWalkLive } from '../context/WalkContext';
import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import { Linking, Platform, StyleSheet, View, Text, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { formatPace } from '../services/walkMath';
import useLiveLocation, { gpsReadyToStart } from '../hooks/useLiveLocation';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import DogAvatarButton from '../components/DogAvatarButton';
import WalkMap from '../components/WalkMap';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

const RING_SIZE = 108;
const STROKE = 8;
// Inset the radius so the stroke and its round end-cap stay fully inside the
// SVG box — Android doesn't clip SVG overflow the way iOS/web do.
const RADIUS = (RING_SIZE - STROKE) / 2 - 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// Centred text box, kept well inside the ring's inner hole (~152px).
const RING_INNER = 74;

// Keeps the screen on during a walk, so tracking doesn't stop when the phone dims.
// Phones only: browsers don't reliably support it.
function KeepScreenOn() {
  useKeepAwake('vitail-walk');
  return null;
}
const canKeepAwake = Platform.OS !== 'web';

// What to tell the user when location can't be used.
const LOCATION_PROBLEMS = {
  denied: 'Vitail needs your location to show where you are and track your walks.',
  off: 'Location services are turned off. Turn them on to see where you are and track walks.',
  unavailable: 'Your location isn’t available right now.',
};

export default function MapScreen() {
  const {
    ready,
    error,
    dailyMeters,
    dailyPoints,
    isWalking,
    isPaused,
    startWalk,
    stopWalk,
    resumeWalk,
    trackingMode,
    backgroundDenied,
    isExpoGo,
    endedWalk,
    dismissEndedWalk,
    locationIssue,
    restoredWalk,
    dailyGoalKm,
  } = useWalk();
  // The walk in progress and the live position (they change every second).
  const { session, position } = useWalkLive();

  const navigation = useNavigation();
  const route = useRoute();
  const focused = useIsFocused();
  const { height: screenHeight } = useWindowDimensions();
  // The map fills what the stats card and Start Walk leave on screen (about 38%).
  const mapHeight = Math.round(Math.min(Math.max(screenHeight * 0.38, 230), 430));
  // Where you are before a walk starts (and whether GPS is good enough to start).
  const live = useLiveLocation(focused && !isWalking);
  const gpsReady = gpsReadyToStart(live.fix);
  const liveCoords = live.fix?.coords
    ? { latitude: live.fix.coords.latitude, longitude: live.fix.coords.longitude }
    : null;
  const mapPosition = (isWalking && position) || liveCoords || session.path[session.path.length - 1] || null;
  const [hideExpoGoNote, setHideExpoGoNote] = useState(false);
  const walkingNow = isWalking && !isPaused;
  const problem = isWalking
    ? locationIssue
    : ['denied', 'off', 'unavailable'].includes(live.status)
      ? live.status
      : null;
  const pace = walkingNow ? formatPace(session.meters, session.seconds) : '';
  // The ring is today's progress towards the daily goal (full once it's met);
  // the line under it is walked vs goal, and the walked part can go past the goal.
  const progress = Math.min(dailyMeters / (dailyGoalKm * 1000), 1);
  const goalMet = progress >= 1;
  const percent = Math.round(progress * 100);
  const dashoffset = CIRCUMFERENCE * (1 - progress);

  // Start Walk on the Home page: start once there's a first location reading,
  // but only if GPS is accurate; otherwise don't start, and wait for the user to
  // press Start when GPS is ready.
  const startRequest = useRef(null);
  useEffect(() => {
    const requested = route.params?.startWalk;
    if (!requested) return;
    navigation.setParams({ startWalk: undefined });
    startRequest.current = Date.now();
  }, [route.params?.startWalk, navigation]);
  useEffect(() => {
    if (!startRequest.current || isWalking || !ready) return;
    if (Date.now() - startRequest.current > 8000) {
      startRequest.current = null; // too late: never start a walk on its own afterwards
    } else if (gpsReady) {
      startRequest.current = null;
      startWalk();
    } else if (live.status !== 'locating') {
      startRequest.current = null; // location is there but not accurate (or not allowed): wait
    }
  }, [live.fix, live.status, gpsReady, isWalking, ready, startWalk]);

  function claimReward() {
    dismissEndedWalk();
    navigation.navigate('Rewards', { from: 'walk' });
  }

  function onMainButton() {
    if (isPaused) resumeWalk();
    else if (isWalking) stopWalk();
    else if (gpsReady) startWalk();
  }
  const mainLabel = isPaused
    ? 'Resume Walk'
    : isWalking
      ? 'Stop Walk'
      : !ready
        ? 'Loading Walks…'
        : gpsReady
          ? 'Start Walk'
          : 'Waiting for GPS…';
  const mainDisabled = !ready || (!isWalking && !gpsReady);
  const gpsHint =
    isWalking || gpsReady || problem
      ? ''
      : live.fix?.coords
        ? `Waiting for an accurate GPS signal (about ±${Math.round(live.fix.coords.accuracy)} m now). Head outside or near a window.`
        : 'Finding your location…';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Track your walk</Text>
          <DogAvatarButton />
        </View>

        {walkingNow && canKeepAwake ? <KeepScreenOn /> : null}
        <View style={[styles.mapCard, { height: mapHeight }]}>
          <WalkMap position={mapPosition} path={session.path} active={walkingNow} height={mapHeight} />
        </View>

        {problem ? (
          <View style={styles.notice} accessibilityRole="alert">
            <Ionicons name="location-outline" size={20} color={COLORS.primary} />
            <View style={styles.noticeCopy}>
              <Text style={styles.noticeText}>{isWalking && error ? error : LOCATION_PROBLEMS[problem]}</Text>
              {Platform.OS === 'web' ? (
                <Text style={styles.noticeHint}>
                  Allow location for this site in your browser settings, then reload.
                </Text>
              ) : (
                <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button" hitSlop={8}>
                  <Text style={styles.noticeLink}>Open settings</Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}
        {walkingNow && isExpoGo && Platform.OS !== 'web' && !hideExpoGoNote ? (
          <View style={styles.notice}>
            <Ionicons name="information-circle-outline" size={20} color={COLORS.secondary} />
            <Text style={[styles.noticeText, styles.noticeCopy]}>
              Background tracking is available in the full build of the app. For now, keep Vitail open during your walk.
            </Text>
            <Pressable
              onPress={() => setHideExpoGoNote(true)}
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              hitSlop={10}
            >
              <Ionicons name="close" size={18} color={COLORS.muted} />
            </Pressable>
          </View>
        ) : null}
        {walkingNow && trackingMode === 'foreground' && backgroundDenied ? (
          <View style={styles.notice}>
            <Ionicons name="information-circle-outline" size={20} color={COLORS.secondary} />
            <View style={styles.noticeCopy}>
              <Text style={styles.noticeText}>
                Background location is off, so keep Vitail open during your walk. To keep tracking with the screen
                locked, allow location “All the time”.
              </Text>
              <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.noticeLink}>Open settings</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {isWalking && restoredWalk ? (
          <Text style={styles.caption}>We picked your walk back up where it left off.</Text>
        ) : null}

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
                r={RADIUS}
                stroke={COLORS.track}
                strokeWidth={STROKE}
                fill="none"
              />
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                stroke={goalMet ? COLORS.success : COLORS.primary}
                strokeWidth={STROKE}
                fill="none"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={dashoffset}
                strokeLinecap="round"
                transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
              />
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={styles.ringPercent} allowFontScaling={false} numberOfLines={1}>
                {percent}%
              </Text>
              <Text style={styles.ringLabel} allowFontScaling={false} numberOfLines={1}>
                OF GOAL
              </Text>
            </View>
          </View>

          <Text style={styles.ringSub} allowFontScaling={false} numberOfLines={1}>
            {(dailyMeters / 1000).toFixed(2)} / {dailyGoalKm.toFixed(2)} km today
          </Text>
          {pace ? (
            <Text style={styles.pace} accessibilityLabel={`Pace ${pace}`}>
              Pace {pace}
            </Text>
          ) : null}

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={[styles.statValue, styles.statValueAccent]}>{(session.meters / 1000).toFixed(2)}</Text>
              <Text style={styles.statLabel}>Kilometers</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {Math.floor(session.seconds / 60)}:{String(session.seconds % 60).padStart(2, '0')}
              </Text>
              <Text style={styles.statLabel}>MIN:SEC</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {dailyPoints}
                <Text style={styles.statValueOf}> / 40</Text>
              </Text>
              <Text style={styles.statLabel}>WALKING PTS TODAY</Text>
            </View>
          </View>
        </View>

        {error && !problem ? (
          <Text accessibilityRole="alert" style={styles.caption}>
            {error}
          </Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.button,
            mainDisabled && styles.buttonDisabled,
            pressed && styles.buttonPressed,
          ]}
          disabled={mainDisabled}
          onPress={onMainButton}
          accessibilityRole="button"
          accessibilityState={{ disabled: mainDisabled }}
        >
          <Ionicons name="paw" size={20} color={COLORS.white} style={styles.buttonIcon} />
          <Text style={styles.buttonText}>{mainLabel}</Text>
        </Pressable>
        {gpsHint ? <Text style={styles.caption}>{gpsHint}</Text> : null}
        {isPaused ? (
          <Pressable onPress={stopWalk} accessibilityRole="button" style={styles.endLink}>
            <Text style={styles.noticeLink}>End walk</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Small pop-up over the screen after a walk: go claim a reward, or stay here. */}
      {endedWalk ? (
        <View style={styles.promptWrap} pointerEvents="box-none">
          <View style={styles.prompt} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <View style={styles.promptTop}>
              <View style={[styles.promptIcon, endedWalk.reason === 'too-fast' && styles.promptIconEnded]}>
                {endedWalk.reason === 'too-fast' ? (
                  <Ionicons name="close" size={22} color={COLORS.primary} />
                ) : (
                  <Ionicons name="checkmark" size={20} color={COLORS.successText} />
                )}
              </View>
              <View style={styles.promptCopy}>
                <Text style={styles.promptTitle}>
                  {endedWalk.reason === 'too-fast' ? 'Walk terminated' : 'Walk complete'}
                </Text>
                {endedWalk.reason === 'too-fast' ? (
                  <Text style={styles.promptReason}>Moving too fast to be walking. Your walk so far is saved.</Text>
                ) : null}
                <Text style={styles.promptText}>
                  {(endedWalk.meters / 1000).toFixed(2)} km · {Math.floor(endedWalk.seconds / 60)}:
                  {String(endedWalk.seconds % 60).padStart(2, '0')}
                </Text>
                <Text style={styles.promptPoints}>
                  +{endedWalk.points} {endedWalk.points === 1 ? 'pt' : 'pts'} earned
                </Text>
                <Text style={styles.promptQuestion}>Would you like to claim a reward?</Text>
              </View>
            </View>
            <View style={styles.promptActions}>
              <Pressable
                onPress={dismissEndedWalk}
                style={({ pressed }) => [styles.promptButton, styles.promptSkip, pressed && styles.buttonPressed]}
                accessibilityRole="button"
              >
                <Text style={styles.promptSkipText}>Not now</Text>
              </Pressable>
              <Pressable
                onPress={claimReward}
                style={({ pressed }) => [styles.promptButton, styles.promptClaim, pressed && styles.buttonPressed]}
                accessibilityRole="button"
              >
                <Text style={styles.promptClaimText}>Claim reward</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, color: COLORS.ink, fontSize: 24, fontWeight: '800' },
  mapCard: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: COLORS.track,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  trackerCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  ringWrap: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  ringCenter: { width: RING_INNER, height: RING_INNER, alignItems: 'center', justifyContent: 'center' },
  ringPercent: {
    color: COLORS.ink,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '800',
    includeFontPadding: false,
    textAlign: 'center',
  },
  ringLabel: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 2,
    includeFontPadding: false,
    textAlign: 'center',
  },
  ringSub: {
    color: COLORS.primary,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
    includeFontPadding: false,
    textAlign: 'center',
    marginBottom: 10,
  },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' },
  // Equal thirds, so a longer label wraps instead of pushing MIN:SEC off centre.
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statValue: { color: COLORS.ink, fontSize: 21, fontWeight: '800' },
  statValueAccent: { color: COLORS.primary },
  statValueOf: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  statLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 2,
    textAlign: 'center',
  },
  caption: { color: COLORS.muted, fontSize: 14, textAlign: 'center' },
  pace: { color: COLORS.ink, fontSize: 13, fontWeight: '800', marginTop: -6, marginBottom: 8 },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
  },
  noticeCopy: { flex: 1, gap: 4 },
  noticeText: { color: COLORS.ink, fontSize: 14, lineHeight: 20 },
  noticeHint: { color: COLORS.muted, fontSize: 12, lineHeight: 17 },
  noticeLink: { color: COLORS.primary, fontSize: 14, fontWeight: '800' },
  endLink: { alignSelf: 'center', minHeight: 40, justifyContent: 'center' },
  buttonDisabled: { opacity: 0.55 },
  promptReason: { color: COLORS.ink, fontSize: 13, lineHeight: 18, marginTop: 4 },
  button: {
    minHeight: 52,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  buttonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  buttonIcon: { marginRight: 9 },
  buttonText: { color: COLORS.white, fontSize: 17, fontWeight: '800' },
  promptWrap: { position: 'absolute', left: 16, right: 16, bottom: 16 },
  prompt: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  promptTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  promptIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptIconEnded: { backgroundColor: COLORS.primarySoft },
  promptCopy: { flex: 1 },
  promptTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800' },
  promptText: { color: COLORS.muted, fontSize: 13, fontWeight: '700', marginTop: 2 },
  promptPoints: { color: COLORS.primary, fontSize: 15, fontWeight: '800', marginTop: 3 },
  promptQuestion: { color: COLORS.ink, fontSize: 14, marginTop: 6 },
  promptActions: { flexDirection: 'row', gap: 10 },
  promptButton: { flex: 1, minHeight: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  promptSkip: { backgroundColor: COLORS.sand },
  promptSkipText: { color: COLORS.muted, fontSize: 15, fontWeight: '800' },
  promptClaim: { backgroundColor: COLORS.primary },
  promptClaimText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
});
