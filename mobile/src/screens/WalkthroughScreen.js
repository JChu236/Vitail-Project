import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useAuth } from '../context/AuthContext';
import { useDogProfile } from '../context/DogProfileContext';
import { markWalkthroughSeen } from '../hooks/useWalkthrough';
import { walkthroughSlides } from '../services/walkthrough';
import { COLORS } from '../theme/colors';

// The app tour: shown once after signing up, and from Settings → App tour.
// Swipe or use Next/Back; Skip (or finishing) marks it as seen.
export default function WalkthroughScreen() {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const { dog } = useDogProfile();
  const slides = walkthroughSlides({ dogName: dog?.name });
  const [index, setIndex] = useState(0);
  const [locationOn, setLocationOn] = useState(false);
  const scroller = useRef(null);
  const last = index === slides.length - 1;

  function goTo(next) {
    const clamped = Math.max(0, Math.min(slides.length - 1, next));
    scroller.current?.scrollTo({ x: clamped * width, animated: true });
    setIndex(clamped);
  }

  function finish() {
    markWalkthroughSeen(user);
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main', { screen: 'Home' });
  }

  async function allowLocation() {
    try {
      if (Platform.OS === 'web') {
        // Only the permission matters here, so any known position will do.
        await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { maximumAge: Infinity, timeout: 15000 }),
        );
        setLocationOn(true);
      } else {
        setLocationOn((await Location.requestForegroundPermissionsAsync()).granted);
      }
    } catch {
      setLocationOn(false);
    }
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.topBar}>
        <Text style={styles.step}>
          {index + 1} of {slides.length}
        </Text>
        {!last ? (
          <Pressable onPress={finish} accessibilityRole="button" accessibilityLabel="Skip the tour" hitSlop={10}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        scrollEventThrottle={16}
        style={styles.pager}
      >
        {slides.map((slide) => (
          <ScrollView
            key={slide.key}
            style={{ width }}
            contentContainerStyle={styles.slide}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.iconCircle}>
              <Ionicons name={slide.icon} size={52} color={COLORS.primary} />
            </View>
            <Text style={styles.title} accessibilityRole="header">
              {slide.title}
            </Text>
            <Text style={styles.body}>{slide.body}</Text>
            {slide.points.length ? (
              <View style={styles.points}>
                {slide.points.map((point) => (
                  <View key={point.text} style={styles.pointRow}>
                    <View style={styles.pointIcon}>
                      <Ionicons name={point.icon} size={18} color={COLORS.primary} />
                    </View>
                    <Text style={styles.pointText}>{point.text}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {slide.key === 'ready' ? (
              <Pressable
                onPress={allowLocation}
                disabled={locationOn}
                style={({ pressed }) => [
                  styles.locationButton,
                  locationOn && styles.locationOn,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <Ionicons
                  name={locationOn ? 'checkmark-circle' : 'location-outline'}
                  size={20}
                  color={locationOn ? COLORS.successText : COLORS.secondary}
                />
                <Text style={[styles.locationText, locationOn && styles.locationTextOn]}>
                  {locationOn ? 'Location is on' : 'Allow location'}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots} accessibilityLabel={`Step ${index + 1} of ${slides.length}`}>
          {slides.map((slide, i) => (
            <View key={slide.key} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
        <View style={styles.buttons}>
          {index > 0 ? (
            <Pressable
              onPress={() => goTo(index - 1)}
              style={({ pressed }) => [styles.button, styles.backButton, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => (last ? finish() : goTo(index + 1))}
            style={({ pressed }) => [styles.button, styles.nextButton, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.nextText}>{last ? "Let's walk" : index === 0 ? 'Show me around' : 'Next'}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingTop: 8,
    minHeight: 44,
  },
  step: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  skip: { color: COLORS.primary, fontSize: 16, fontWeight: '800' },
  pager: { flex: 1 },
  slide: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 16 },
  iconCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 22,
  },
  title: { color: COLORS.ink, fontSize: 27, fontWeight: '800', textAlign: 'center' },
  body: { color: COLORS.muted, fontSize: 16, lineHeight: 23, textAlign: 'center', marginTop: 10 },
  points: { marginTop: 22, backgroundColor: COLORS.card, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6 },
  pointRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  pointIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointText: { flex: 1, color: COLORS.ink, fontSize: 15, lineHeight: 20 },
  locationButton: {
    marginTop: 24,
    alignSelf: 'center',
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
    backgroundColor: COLORS.secondarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationOn: { backgroundColor: COLORS.successSoft },
  locationText: { color: COLORS.secondary, fontSize: 15, fontWeight: '800' },
  locationTextOn: { color: COLORS.successText },
  footer: { paddingHorizontal: 22, paddingBottom: 12, gap: 16 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.track },
  dotOn: { width: 22, backgroundColor: COLORS.primary },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, minHeight: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  backButton: { backgroundColor: COLORS.sand, flex: 0.6 },
  backText: { color: COLORS.muted, fontSize: 16, fontWeight: '800' },
  nextButton: { backgroundColor: COLORS.primary },
  nextText: { color: COLORS.white, fontSize: 17, fontWeight: '800' },
  pressed: { opacity: 0.85 },
});
