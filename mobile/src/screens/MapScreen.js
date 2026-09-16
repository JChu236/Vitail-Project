import { useWalk } from '../context/WalkContext';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet, View, Text, ScrollView, ImageBackground, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

const COLORS = {
  parchment: '#F0EEE9', blue: '#0F4C81', copper: '#CD533B',
  ink: '#263238', muted: '#687078', card: '#FFFCF7', white: '#FFFFFF', track: '#DDD9D0',
};


const RING_SIZE = 184;
const STROKE = 12;
// Inset the radius so the stroke and its round end-cap stay fully inside the
// SVG box — Android doesn't clip SVG overflow the way iOS/web do.
const RADIUS = (RING_SIZE - STROKE) / 2 - 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// Centred text box, kept well inside the ring's inner hole (~152px).
const RING_INNER = 118;

export default function MapScreen() {
  const { ready, error, session, dailyMeters, dailyPoints, isWalking, startWalk, stopWalk } = useWalk();

  const navigation = useNavigation();
  const progress = Math.min(dailyMeters / 5000, 1);
  const percent = Math.round(progress * 100);
  const dashoffset = CIRCUMFERENCE * (1 - progress);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                  <Text style={styles.title}>Track your walk</Text>
                  <View style={styles.avatar} accessibilityLabel="Dog avatar">
                    <Text style={styles.avatarFace}>🐶</Text>
                  </View>
                </View>

        <View style={styles.mapCard}>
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
                stroke={COLORS.blue} strokeWidth={STROKE} fill="none"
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
              <Text style={styles.statValue}>{dailyPoints}</Text>
              <Text style={styles.statLabel}>PTS TODAY</Text>
            </View>
          </View>
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.caption}>{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          disabled={!ready}
          onPress={() => { if (isWalking) { 
                              stopWalk(); navigation.navigate('Rewards');
                            } else {
                              startWalk();
                            }
}}
        >
          <Text style={styles.buttonIcon}>🐾</Text>
          <Text style={styles.buttonText}>{isWalking ? 'Stop Walk' : ready ? 'Start Walk' : 'Loading Walks…'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 20, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  avatar: { width: 56, height: 56, borderRadius: 22, marginLeft: 12, backgroundColor: '#E6D6BE', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '3deg' }] },
  avatarFace: { fontSize: 32 },
  mapCard: {
    height: 200, borderRadius: 22, overflow: 'hidden', backgroundColor: COLORS.track,
    shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3,
  },
  map: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mapImage: { borderRadius: 22 },
  pin: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.blue,
    borderWidth: 3, borderColor: COLORS.white,
    shadowColor: COLORS.blue, shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  trackerCard: {
    backgroundColor: COLORS.white, borderRadius: 22, paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center',
    shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3,
  },
  ringWrap: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  ringCenter: { width: RING_INNER, height: RING_INNER, alignItems: 'center', justifyContent: 'center' },
  ringPercent: { color: COLORS.ink, fontSize: 34, lineHeight: 40, fontWeight: '800', includeFontPadding: false, textAlign: 'center' },
  ringLabel: { color: COLORS.muted, fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 1.5, marginTop: 4, includeFontPadding: false, textAlign: 'center' },
  ringSub: { color: COLORS.blue, fontSize: 14, lineHeight: 18, fontWeight: '700', includeFontPadding: false, textAlign: 'center', marginBottom: 20 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' },
  stat: { alignItems: 'center' },
  statValue: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  statValueAccent: { color: COLORS.blue },
  statLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.2, marginTop: 4 },
  caption: { color: COLORS.muted, fontSize: 14, textAlign: 'center' },
  button: {
    minHeight: 58, borderRadius: 20, backgroundColor: COLORS.blue,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    shadowColor: COLORS.blue, shadowOpacity: 0.24, shadowRadius: 8, shadowOffset: { width: 0, height: 5 }, elevation: 4,
  },
  buttonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  buttonIcon: { fontSize: 20, marginRight: 9 },
  buttonText: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
});
