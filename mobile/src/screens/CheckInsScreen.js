import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import CafeImage from '../components/CafeImage';
import { useAuth } from '../context/AuthContext';
import { useWalk } from '../context/WalkContext';
import usePlaces from '../hooks/usePlaces';
import useCurrentFix from '../hooks/useCurrentFix';
import usePlaceCheckIn, { checkInLocationHelp } from '../hooks/usePlaceCheckIn';
import { CHECKIN_TYPES, nextCheckinLabel } from '../services/checkins';
import { cafesByDistance } from '../services/cafes';
import { pageOf } from '../services/historyGroups';
import { CHECKIN_POINTS, PLACE_TYPES, formatRemaining, placeLabel } from '../services/places';
import { formatDistance } from '../services/rewardDistance';
import { backgroundCheckinsAllowed, requestBackgroundCheckins } from '../services/checkinTracker';
import { backgroundSupported } from '../services/walkTracker';
import { COLORS } from '../theme/colors';

// Places to check in at, in two groups: vet & council (reference number,
// reviewed by the team) and dog parks, restaurants and cafes (on location:
// stay inside the place's area for a few minutes, then check in on its page).
const VET_COUNCIL = [
  { type: 'vet_check', icon: 'medkit-outline' },
  { type: 'council_registration', icon: 'document-text-outline' },
];
const FILTERS = [{ id: 'all', label: 'All' }, ...Object.entries(PLACE_TYPES).map(([id, t]) => ({ id, label: t.plural }))];

export default function CheckInsScreen({ navigation }) {
  const { user } = useAuth();
  const { checkins, checkinsReady, checkinsError, nextCheckinDate } = useWalk();
  const { places } = usePlaces();
  const location = useCurrentFix(10000);
  const { now, stateFor, checkedInToday } = usePlaceCheckIn(location);
  const doneAt = checkedInToday ? places.find((p) => p.id === checkedInToday) : null;
  const [filter, setFilter] = useState('all');
  const [openOnly, setOpenOnly] = useState(false);
  // Which 10 places are showing (0 = the closest; see pageOf).
  const [pageStart, setPageStart] = useState(0);

  // Each visit to this page starts with the closest 10 again; coming back from a
  // place's page keeps the list as it was.
  const openedPlace = useRef(false);
  // Whether timers can keep going in the background ("Allow all the time").
  const [backgroundOn, setBackgroundOn] = useState(true);
  useFocusEffect(useCallback(() => {
    if (!openedPlace.current) setPageStart(0);
    openedPlace.current = false;
    if (backgroundSupported) backgroundCheckinsAllowed().then(setBackgroundOn);
  }, []));

  function status(type) {
    if (!user) return { text: 'Sign in to claim', tone: 'muted' };
    if (checkinsError) return { text: "Couldn't load your check-ins. Check your connection.", tone: 'muted' };
    if (!checkinsReady) return { text: 'Loading your check-ins…', tone: 'muted' };
    if (checkins.some((c) => c.type === type && c.status === 'pending')) return { text: 'Waiting for review', tone: 'blue' };
    // Already claimed: when it can be claimed again (yearly limit, 60 days between vet checks).
    const next = nextCheckinDate(type);
    if (next) return { text: nextCheckinLabel(next), tone: 'blue' };
    return null;
  }

  const sorted = cafesByDistance(filter === 'all' ? places : places.filter((p) => p.type === filter), location.fix, new Date(now))
    .filter((p) => !openOnly || p.status.open === true);
  const page = pageOf(sorted, pageStart);
  const pageLabel = page.total > page.items.length ? `${page.start + 1}–${page.start + page.items.length} of ${page.total}` : `${page.total}`;
  // "Nearby dog parks", "Cafes", "Nearby places", …
  const kind = filter === 'all' ? null : PLACE_TYPES[filter];
  const heading = location.fix ? `Nearby ${kind ? kind.plural.toLowerCase() : 'places'}` : kind ? kind.plural : 'All places';

  function chooseFilter(id) {
    setFilter(id);
    setPageStart(0);
  }

  function openPlace(place) {
    openedPlace.current = true;
    navigation.navigate('Place', { placeId: place.id });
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
        {/* One check-in a day, at any of the three kinds of place. */}
        {checkedInToday ? (
          // Already checked in today: say where, and when the next one opens.
          <View style={[styles.sharedPoints, styles.sharedPointsDone]} accessibilityLiveRegion="polite">
            <View style={styles.doneRow}>
              <Ionicons name="checkmark-circle" size={20} color={COLORS.successText} />
              <Text style={[styles.sharedPointsValue, styles.doneValue]}>Checked in today · +{CHECKIN_POINTS} pts</Text>
            </View>
            <Text style={styles.sharedPointsText}>
              {doneAt ? `At ${doneAt.name}. ` : ''}Your next check-in opens tomorrow.
            </Text>
          </View>
        ) : (
          <View style={styles.sharedPoints}>
            <Text style={styles.sharedPointsValue}>+{CHECKIN_POINTS} pts a day</Text>
            <Text style={styles.sharedPointsText}>
              Stay {PLACE_TYPES.dog_park.minutes} min at a dog park, {PLACE_TYPES.cafe.minutes} at a cafe
              or {PLACE_TYPES.restaurant.minutes} at a restaurant.
            </Text>
          </View>
        )}

        {backgroundSupported && !backgroundOn ? (
          <View style={styles.backgroundNote}>
            <Text style={styles.locationNoteText}>
              Keep timers going when Vitail is in the background: allow location "All the time".
            </Text>
            <Pressable onPress={() => requestBackgroundCheckins().then(setBackgroundOn)} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.retry}>Turn on</Text>
            </Pressable>
          </View>
        ) : null}

        {!location.fix ? (
          <View style={styles.locationNote} accessibilityLiveRegion="polite">
            <Text style={styles.locationNoteText}>
              {location.status === 'locating' ? 'Finding your location…' : checkInLocationHelp(location.status)}
            </Text>
            {location.status !== 'locating' ? (
              <Pressable onPress={location.locate} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.retry}>Try again</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <Pressable
              key={f.id}
              onPress={() => chooseFilter(f.id)}
              style={({ pressed }) => [styles.filter, filter === f.id && styles.filterOn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === f.id }}
            >
              <Text style={[styles.filterText, filter === f.id && styles.filterTextOn]}>{f.label}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => { setOpenOnly((on) => !on); setPageStart(0); }}
            style={({ pressed }) => [styles.filter, openOnly && styles.filterOn, pressed && styles.pressed]}
            accessibilityRole="switch"
            accessibilityState={{ checked: openOnly }}
          >
            <Text style={[styles.filterText, openOnly && styles.filterTextOn]}>Open now</Text>
          </Pressable>
        </View>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>{heading}</Text>
          {sorted.length ? <Text style={styles.listCount}>{pageLabel}</Text> : null}
        </View>

        {page.prevStart !== null ? (
          <Pressable onPress={() => setPageStart(page.prevStart)} style={({ pressed }) => [styles.showMore, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={styles.showMoreText}>Show closer</Text>
            <Ionicons name="chevron-up" size={18} color={COLORS.primary} />
          </Pressable>
        ) : null}
        {page.items.map((place) => (
          <PlaceCard key={place.id} place={place} state={stateFor(place)} onPress={() => openPlace(place)} />
        ))}
        {!sorted.length ? <Text style={styles.note}>{openOnly ? 'Nothing open here right now.' : 'No places listed here yet.'}</Text> : null}

        {page.nextStart !== null ? (
          <Pressable onPress={() => setPageStart(page.nextStart)} style={({ pressed }) => [styles.showMore, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={styles.showMoreText}>Show further</Text>
            <Ionicons name="chevron-down" size={18} color={COLORS.primary} />
          </Pressable>
        ) : null}

        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Main', { screen: 'Points History', params: { tab: 'checkin' } })}
          style={({ pressed }) => [styles.historyLink, pressed && styles.pressed]}>
          <Text style={styles.link}>See your check-ins in History ›</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

// One place in the list: what it is, how far, and a short check-in status.
// Opens the place's page, where the check-in happens.
function PlaceCard({ place, state, onPress }) {
  const type = PLACE_TYPES[place.type];
  const distance = place.proximity ? `${formatDistance(place.proximity.meters)} away` : null;
  const pill = state.kind === 'done' ? { text: 'Checked in today', style: styles.pillDone, textStyle: styles.pillDoneText }
    : state.kind === 'used' ? { text: 'Done for today', style: styles.pillUsed, textStyle: styles.pillUsedText }
    : state.kind === 'ready' ? { text: 'Ready to check in', style: styles.pillReady, textStyle: styles.pillReadyText }
      : state.kind === 'waiting' ? { text: `You're here · ${formatRemaining(state.remainingMs)} left`, style: styles.pillWaiting, textStyle: styles.pillWaitingText }
        : null;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.placeCard, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${place.name}${distance ? `, ${distance}` : ''}${pill ? `, ${pill.text}` : ''}, see details`}
    >
      <CafeImage uri={place.imageUrl} icon={type.icon} style={styles.placeThumb} iconSize={24} />
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle} numberOfLines={2}>{place.name}</Text>
        <Text style={styles.rowCaption} numberOfLines={1}>
          {placeLabel(place)}{' · '}
          <Text style={place.status.open ? styles.openNow : null}>
            {place.status.open ? 'Open now' : place.status.open === false ? 'Closed' : 'Hours not listed'}
          </Text>
        </Text>
        {place.address ? <Text style={styles.rowCaption} numberOfLines={1}>{place.address}</Text> : null}
        {pill ? (
          <View style={[styles.pill, pill.style]}><Text style={[styles.pillText, pill.textStyle]}>{pill.text}</Text></View>
        ) : null}
      </View>
      {/* How far away, easy to scan down the list. */}
      <View style={styles.distanceBox}>
        <Text style={styles.distanceValue}>{place.proximity ? formatDistance(place.proximity.meters) : '–'}</Text>
        <Text style={styles.distanceLabel}>{place.proximity ? 'away' : 'distance'}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
    </Pressable>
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
  rowCopy: { flex: 1 },
  rowTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  rowCaption: { color: COLORS.muted, fontSize: 13, marginTop: 2 },
  badge: { color: COLORS.muted, fontSize: 12, fontWeight: '800', marginTop: 4 },
  badgeBlue: { color: COLORS.secondary },
  sharedPoints: { backgroundColor: COLORS.primarySoft, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10 },
  sharedPointsValue: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  sharedPointsText: { color: COLORS.ink, fontSize: 13, lineHeight: 18, marginTop: 2 },
  note: { color: COLORS.muted, fontSize: 13, lineHeight: 18, marginTop: 8 },
  historyLink: { minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 18 },
  pressed: { opacity: 0.75 },
  locationNote: { backgroundColor: COLORS.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, gap: 6, marginBottom: 10 },
  locationNoteText: { color: COLORS.ink, fontSize: 13, lineHeight: 18 },
  retry: { color: COLORS.primary, fontSize: 13, fontWeight: '800' },
  backgroundNote: { backgroundColor: COLORS.secondarySoft, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, gap: 6, marginBottom: 10 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  filter: {
    minHeight: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center',
    backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border,
  },
  filterOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { color: COLORS.ink, fontSize: 13, fontWeight: '700' },
  filterTextOn: { color: COLORS.white },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 12, marginBottom: 8 },
  listTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  listCount: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  placeCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 12, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  placeThumb: { width: 56, height: 56, borderRadius: 14 },
  distanceBox: { alignItems: 'flex-end', minWidth: 52 },
  distanceValue: { color: COLORS.ink, fontSize: 15, fontWeight: '800' },
  distanceLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '700' },
  openNow: { color: COLORS.successText, fontWeight: '700' },
  pill: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginTop: 6 },
  pillText: { fontSize: 12, fontWeight: '800' },
  pillDone: { backgroundColor: COLORS.successSoft },
  pillDoneText: { color: COLORS.successText },
  pillUsed: { backgroundColor: '#EFE9DF' },
  pillUsedText: { color: COLORS.muted },
  sharedPointsDone: { backgroundColor: COLORS.successSoft },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  doneValue: { color: COLORS.successText },
  pillReady: { backgroundColor: COLORS.primary },
  pillReadyText: { color: COLORS.white },
  pillWaiting: { backgroundColor: COLORS.secondarySoft },
  pillWaitingText: { color: COLORS.secondary },
  showMore: {
    minHeight: 48, borderRadius: 16, borderWidth: 2, borderColor: COLORS.primary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2, marginBottom: 10,
  },
  showMoreText: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
});
