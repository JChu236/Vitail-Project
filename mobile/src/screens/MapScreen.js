import { useState } from 'react';
import { useWalk } from '../context/WalkContext';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet, View, Text, ScrollView, ImageBackground, Pressable, useWindowDimensions } from 'react-native';
import { walkingPoints } from '../services/walkMath';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import DogAvatarButton from '../components/DogAvatarButton';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';



const RING_SIZE = 140;
const STROKE = 10;
// Inset the radius so the stroke and its round end-cap stay fully inside the
// SVG box — Android doesn't clip SVG overflow the way iOS/web do.
const RADIUS = (RING_SIZE - STROKE) / 2 - 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// Centred text box, kept well inside the ring's inner hole (~152px).
const RING_INNER = 96;

export default function MapScreen() {
  const { ready, error, session, dailyMeters, dailyPoints, isWalking, startWalk, stopWalk } = useWalk();

  const navigation = useNavigation();
  const { height: screenHeight } = useWindowDimensions();
  // The map takes about half the screen (within sensible limits).
  const mapHeight = Math.round(Math.min(Math.max(screenHeight * 0.5, 300), 560));
  // The walk that just ended, while the "claim a reward?" prompt is showing.
  const [finishedWalk, setFinishedWalk] = useState(null);
  const progress = Math.min(dailyMeters / 5000, 1);
  const percent = Math.round(progress * 100);
  const dashoffset = CIRCUMFERENCE * (1 - progress);

  function endWalk() {
    setFinishedWalk({
      meters: session.meters,
      seconds: session.seconds,
      points: walkingPoints(dailyMeters) - walkingPoints(dailyMeters - session.meters),
    });
    stopWalk();
  }

  function claimReward() {
    setFinishedWalk(null);
    navigation.navigate('Rewards', { from: 'walk' });
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Track your walk</Text>
          <DogAvatarButton />
        </View>

        <View style={[styles.mapCard, { height: mapHeight }]}>
          <ImageBackground
            source={require('../../assets/map-placeholder.png')}
            style={styles.map}
            imageStyle={styles.mapImage}
            resizeMode="cover"
          >
            <View style={styles.pin} />
          </ImageBackground>
        </View>

        <View style={styles.trackerCard}>
          <View style={styles.ringWrap}>
            <Svg
              style={StyleSheet.absoluteFill}
              width={RING_SIZE}
              height={RING_SIZE}
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            >
              <Circle
                cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RADIUS}
                stroke={COLORS.track} strokeWidth={STROKE} fill="none"
              />
              <Circle
                cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RADIUS}
                stroke={COLORS.primary} strokeWidth={STROKE} fill="none"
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
            {(dailyMeters / 1000).toFixed(2)} / 5.00 km today
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={[styles.statValue, styles.statValueAccent]}>{(session.meters / 1000).toFixed(2)}</Text>
              <Text style={styles.statLabel}>Kilometers</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{Math.floor(session.seconds / 60)}:{String(session.seconds % 60).padStart(2, '0')}</Text>
              <Text style={styles.statLabel}>MIN:SEC</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {dailyPoints}<Text style={styles.statValueOf}> / 40</Text>
              </Text>
              <Text style={styles.statLabel}>WALKING PTS TODAY</Text>
            </View>
          </View>
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.caption}>{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          disabled={!ready}
          onPress={() => {
            if (isWalking) endWalk();
            else { setFinishedWalk(null); startWalk(); }
          }}
        >
          <Ionicons name="paw" size={20} color={COLORS.white} style={styles.buttonIcon} />
          <Text style={styles.buttonText}>{isWalking ? 'Stop Walk' : ready ? 'Start Walk' : 'Loading Walks…'}</Text>
        </Pressable>
      </ScrollView>

      {/* Small pop-up over the screen after a walk: go claim a reward, or stay here. */}
      {finishedWalk ? (
        <View style={styles.promptWrap} pointerEvents="box-none">
          <View style={styles.prompt} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <View style={styles.promptTop}>
              <View style={styles.promptIcon}>
                <Ionicons name="checkmark" size={20} color={COLORS.successText} />
              </View>
              <View style={styles.promptCopy}>
                <Text style={styles.promptTitle}>Walk complete</Text>
                <Text style={styles.promptText}>
                  {(finishedWalk.meters / 1000).toFixed(2)} km · {Math.floor(finishedWalk.seconds / 60)}:{String(finishedWalk.seconds % 60).padStart(2, '0')}
                </Text>
                <Text style={styles.promptPoints}>+{finishedWalk.points} {finishedWalk.points === 1 ? 'pt' : 'pts'} earned</Text>
                <Text style={styles.promptQuestion}>Would you like to claim a reward?</Text>
              </View>
            </View>
            <View style={styles.promptActions}>
              <Pressable
                onPress={() => setFinishedWalk(null)}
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
  content: { padding: 20, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  mapCard: {
    borderRadius: 22, overflow: 'hidden', backgroundColor: COLORS.track,
    shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3,
  },
  map: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mapImage: { borderRadius: 22 },
  pin: {
    // The user's location stays blue, the colour people expect for "you are here".
    width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.secondary,
    borderWidth: 3, borderColor: COLORS.white,
    shadowColor: COLORS.secondary, shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  trackerCard: {
    backgroundColor: COLORS.white, borderRadius: 22, paddingVertical: 20, paddingHorizontal: 20, alignItems: 'center',
    shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3,
  },
  ringWrap: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  ringCenter: { width: RING_INNER, height: RING_INNER, alignItems: 'center', justifyContent: 'center' },
  ringPercent: { color: COLORS.ink, fontSize: 28, lineHeight: 34, fontWeight: '800', includeFontPadding: false, textAlign: 'center' },
  ringLabel: { color: COLORS.muted, fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 1.5, marginTop: 4, includeFontPadding: false, textAlign: 'center' },
  ringSub: { color: COLORS.primary, fontSize: 14, lineHeight: 18, fontWeight: '700', includeFontPadding: false, textAlign: 'center', marginBottom: 14 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' },
  // Equal thirds, so a longer label wraps instead of pushing MIN:SEC off centre.
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statValue: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  statValueAccent: { color: COLORS.primary },
  statValueOf: { color: COLORS.muted, fontSize: 16, fontWeight: '700' },
  statLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: 4, textAlign: 'center' },
  caption: { color: COLORS.muted, fontSize: 14, textAlign: 'center' },
  button: {
    minHeight: 58, borderRadius: 20, backgroundColor: COLORS.primary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    shadowColor: COLORS.primary, shadowOpacity: 0.24, shadowRadius: 8, shadowOffset: { width: 0, height: 5 }, elevation: 4,
  },
  buttonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  buttonIcon: { marginRight: 9 },
  buttonText: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  promptWrap: { position: 'absolute', left: 16, right: 16, bottom: 16 },
  prompt: {
    backgroundColor: COLORS.card, borderRadius: 22, padding: 16, gap: 14, borderWidth: 1, borderColor: COLORS.border,
    shadowColor: '#51483C', shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  promptTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  promptIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.successSoft, alignItems: 'center', justifyContent: 'center' },
  promptCopy: { flex: 1 },
  promptTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800' },
  promptText: { color: COLORS.muted, fontSize: 13, fontWeight: '700', marginTop: 2 },
  promptPoints: { color: COLORS.primary, fontSize: 15, fontWeight: '800', marginTop: 3 },
  promptQuestion: { color: COLORS.ink, fontSize: 14, marginTop: 6 },
  promptActions: { flexDirection: 'row', gap: 10 },
  promptButton: { flex: 1, minHeight: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  promptSkip: { backgroundColor: '#EFE9DF' },
  promptSkipText: { color: COLORS.muted, fontSize: 15, fontWeight: '800' },
  promptClaim: { backgroundColor: COLORS.primary },
  promptClaimText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
});
