import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useWalk } from '../context/WalkContext';
import { CHECKIN_TYPES } from '../services/checkins';
import { COLORS } from '../theme/colors';

// Places to check in at, in two groups: vet & council (reference number,
// reviewed by the team) and dog-friendly places (on-location check-in, later).
const VET_COUNCIL = [
  { type: 'vet_check', icon: 'medkit-outline' },
  { type: 'council_registration', icon: 'document-text-outline' },
];
const PLACES = [
  { id: 'dog-park', label: 'Dog parks', icon: 'leaf-outline', caption: 'Off-leash areas and dog-friendly parks' },
  { id: 'restaurant', label: 'Restaurants', icon: 'restaurant-outline', caption: 'Dog-friendly restaurants' },
  { id: 'cafe', label: 'Cafes', icon: 'cafe-outline', caption: 'Dog-friendly cafes' },
];

export default function CheckInsScreen({ navigation }) {
  const { user } = useAuth();
  const { checkins, checkinsReady, checkinsError } = useWalk();

  function status(type) {
    if (!user) return { text: 'Sign in to claim', tone: 'muted' };
    if (checkinsError) return { text: "Couldn't load your check-ins. Check your connection.", tone: 'muted' };
    if (!checkinsReady) return { text: 'Loading your check-ins…', tone: 'muted' };
    if (checkins.some((c) => c.type === type && c.status === 'pending')) return { text: 'Waiting for review', tone: 'blue' };
    return null;
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.link}>‹ Back</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>Check in</Text>
        <Text style={styles.subtitle}>Earn bonus points for looking after your dog and getting out together.</Text>

        <Text style={styles.sectionLabel}>VET & COUNCIL</Text>
        <View style={styles.card}>
          {VET_COUNCIL.map(({ type, icon }, index) => {
            const info = CHECKIN_TYPES[type];
            const badge = status(type);
            return (
              <View key={type}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${info.label}, ${info.points} points${badge ? `, ${badge.text}` : ''}`}
                  accessibilityState={{ disabled: !user }}
                  disabled={!user}
                  onPress={() => navigation.navigate('CheckInForm', { type })}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <View style={styles.iconTile}><Ionicons name={icon} size={22} color={COLORS.primary} /></View>
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowTitle}>{info.label}</Text>
                    <Text style={styles.rowCaption}>+{info.points} pts · {info.limit}</Text>
                    {badge ? <Text style={[styles.badge, badge.tone === 'blue' && styles.badgeBlue]}>{badge.text}</Text> : null}
                  </View>
                  {user ? <Ionicons name="chevron-forward" size={20} color={COLORS.muted} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
        <Text style={styles.note}>
          {user
            ? 'Enter the reference number from your vet or council. We check it, then add your points.'
            : 'Vet and council check-ins are checked by our team, so they need an account. Sign up in Settings.'}
        </Text>

        <Text style={styles.sectionLabel}>DOG PARKS, RESTAURANTS & CAFES</Text>
        {/* One shared daily award across all three kinds of place. */}
        <View style={styles.sharedPoints}>
          <Text style={styles.sharedPointsValue}>+12 pts once a day</Text>
          <Text style={styles.sharedPointsText}>for one check-in at any dog park, restaurant or cafe</Text>
        </View>
        <View style={styles.card}>
          {PLACES.map(({ id, label, icon, caption }, index) => (
            <View key={id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <View style={styles.row} accessibilityLabel={`${label}, coming soon`}>
                <View style={[styles.iconTile, styles.iconTileMuted]}><Ionicons name={icon} size={22} color={COLORS.muted} /></View>
                <View style={styles.rowCopy}>
                  <Text style={[styles.rowTitle, styles.mutedText]}>{label}</Text>
                  <Text style={styles.rowCaption}>{caption}</Text>
                </View>
                <View style={styles.soonPill}><Text style={styles.soonText}>Coming soon</Text></View>
              </View>
            </View>
          ))}
        </View>
        <Text style={styles.note}>Coming soon: when you're at one of these places, tap "Check in here" and we'll confirm you're there using your location.</Text>

        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Main', { screen: 'Points History', params: { tab: 'checkin' } })}
          style={({ pressed }) => [styles.historyLink, pressed && styles.pressed]}>
          <Text style={styles.link}>See your check-ins in History ›</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 20, paddingBottom: 40 },
  backButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.ink },
  subtitle: { color: COLORS.muted, fontSize: 15, marginTop: 4, marginBottom: 8, lineHeight: 21 },
  sectionLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginTop: 18, marginBottom: 8 },
  card: { backgroundColor: COLORS.card, borderRadius: 22, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  divider: { height: 1, backgroundColor: COLORS.border },
  iconTile: { width: 42, height: 42, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' },
  iconTileMuted: { backgroundColor: '#EFE9DF' },
  rowCopy: { flex: 1 },
  rowTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  mutedText: { color: COLORS.muted },
  rowCaption: { color: COLORS.muted, fontSize: 13, marginTop: 2 },
  badge: { color: COLORS.muted, fontSize: 12, fontWeight: '800', marginTop: 4 },
  badgeBlue: { color: COLORS.secondary },
  soonPill: { backgroundColor: '#EFE9DF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  soonText: { color: COLORS.muted, fontSize: 11, fontWeight: '800' },
  sharedPoints: { backgroundColor: COLORS.primarySoft, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10 },
  sharedPointsValue: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  sharedPointsText: { color: COLORS.ink, fontSize: 13, lineHeight: 18, marginTop: 2 },
  note: { color: COLORS.muted, fontSize: 13, lineHeight: 18, marginTop: 8 },
  historyLink: { minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 18 },
  pressed: { opacity: 0.75 },
});
