import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PlacePhoto from './PlacePhoto';
import { openLink } from '../services/links';
import { COLORS } from '../theme/colors';

// The layout shared by a partner venue's page (CafeScreen) and a check-in
// place's page (PlaceScreen): photo with a back button, open/"You're here"
// pills, info rows, opening hours and directions. `placeStyles` has the page
// styles both screens use around these pieces.

export function PlaceHero({ imageUrl, icon, photoLabel, backLabel, onBack }) {
  const { top } = useSafeAreaInsets();
  return (
    <View>
      <PlacePhoto
        uri={imageUrl}
        icon={icon}
        style={[styles.hero, { height: 230 + top }]}
        iconSize={46}
        label={photoLabel}
      />
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, { top: top + 10 }, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        hitSlop={8}
      >
        <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
      </Pressable>
    </View>
  );
}

// Open/closed (from placeOpenStatus or openStatus), plus "You're here" when `here`.
export function StatusPills({ status, here }) {
  return (
    <View style={styles.pills}>
      <View style={[styles.pill, status.open ? styles.openPill : styles.closedPill]}>
        <Text style={[styles.pillText, status.open ? styles.openText : styles.closedText]}>{status.label}</Text>
      </View>
      {here ? (
        <View style={[styles.pill, styles.herePill]}>
          <Text style={[styles.pillText, styles.hereText]}>You're here</Text>
        </View>
      ) : null}
    </View>
  );
}

export function InfoRow({ icon, text }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={COLORS.primary} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

// The week's hours (from weekHours), today in bold.
export function OpeningHours({ hours }) {
  if (!hours.length) return <Text style={[styles.hoursText, styles.hours]}>Not listed yet</Text>;
  return (
    <View style={styles.hours}>
      {hours.map((h) => (
        <View key={h.day} style={styles.hoursRow}>
          <Text style={[styles.hoursText, h.today && styles.hoursToday]}>{h.day}</Text>
          <Text style={[styles.hoursText, h.today && styles.hoursToday]}>{h.text}</Text>
        </View>
      ))}
    </View>
  );
}

export function DirectionsButton({ url }) {
  return (
    <Pressable
      onPress={() => openLink(url)}
      style={({ pressed }) => [styles.directions, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      <Ionicons name="navigate-outline" size={18} color={COLORS.white} />
      <Text style={styles.directionsText}>Get directions</Text>
    </Pressable>
  );
}

// When the place isn't in the list (removed, or a stale link).
export function PlaceNotFound({ title, text, backLabel, onBack }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[placeStyles.screen, styles.missing, { paddingTop: top + 20 }]}>
      <Text style={styles.missingTitle}>{title}</Text>
      <Text style={styles.missingText}>{text}</Text>
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.directions, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.directionsText}>{backLabel}</Text>
      </Pressable>
    </View>
  );
}

export const placeStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.parchment },
  scroll: { paddingBottom: 36 },
  body: { paddingHorizontal: 20, marginTop: -26 },
  infoCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 20, gap: 4 },
  name: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  description: { color: COLORS.muted, fontSize: 14, lineHeight: 20, marginTop: 10 },
  sectionTitle: { marginTop: 26, fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sectionHint: { marginTop: 4, marginBottom: 12, color: COLORS.muted, fontSize: 13, lineHeight: 18 },
  pressed: { opacity: 0.8 },
});

const styles = StyleSheet.create({
  hero: { width: '100%' },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 252, 247, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.ink,
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 12, fontWeight: '800' },
  openPill: { backgroundColor: COLORS.successSoft },
  openText: { color: COLORS.successText },
  closedPill: { backgroundColor: COLORS.sand },
  closedText: { color: COLORS.muted },
  herePill: { backgroundColor: COLORS.secondarySoft },
  hereText: { color: COLORS.secondary },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  infoText: { flex: 1, color: COLORS.ink, fontSize: 14, lineHeight: 19 },
  hours: { marginTop: 6, marginLeft: 28, gap: 3 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between' },
  hoursText: { color: COLORS.muted, fontSize: 13 },
  hoursToday: { color: COLORS.ink, fontWeight: '800' },
  directions: {
    marginTop: 16,
    minHeight: 46,
    borderRadius: 16,
    backgroundColor: COLORS.secondary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  directionsText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
  missing: { paddingHorizontal: 24, gap: 8 },
  missingTitle: { color: COLORS.ink, fontSize: 24, fontWeight: '800' },
  missingText: { color: COLORS.muted, fontSize: 15 },
  pressed: { opacity: 0.8 },
});
