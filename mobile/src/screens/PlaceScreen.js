import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import CafeImage from '../components/CafeImage';
import CheckInStatus from '../components/CheckInStatus';
import usePlaces from '../hooks/usePlaces';
import useCafes from '../hooks/useCafes';
import useCurrentFix from '../hooks/useCurrentFix';
import usePlaceCheckIn, { checkInLocationHelp } from '../hooks/usePlaceCheckIn';
import { directionsUrl, placeOpenStatus, walkingTime, weekHours } from '../services/cafes';
import { CHECKIN_POINTS, PLACE_TYPES, geofence, placeLabel, rewardsVenueFor } from '../services/places';
import { formatDistance } from '../services/rewardDistance';
import { COLORS } from '../theme/colors';
import { openLink } from '../services/links';

// One check-in place (dog park, restaurant or cafe): photo, details, hours,
// directions, and its check-in. The timer starts by itself when the user is
// inside its area (PlaceVisitsContext); after the minimum stay they check in here.
export default function PlaceScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { top } = useSafeAreaInsets();
  const { places } = usePlaces();
  const { cafes } = useCafes();
  const place = places.find((p) => p.id === route.params?.placeId) || null;
  const location = useCurrentFix(10000);
  const { now, stateFor, checkIn, checking, message } = usePlaceCheckIn(location);

  const back = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('CheckIns'));

  if (!place) {
    return (
      <View style={[styles.screen, styles.missing, { paddingTop: top + 20 }]}>
        <Text style={styles.missingTitle}>Place not found</Text>
        <Text style={styles.missingText}>This place may no longer be listed.</Text>
        <Pressable onPress={back} style={({ pressed }) => [styles.directions, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={styles.directionsText}>Back to check in</Text>
        </Pressable>
      </View>
    );
  }

  const type = PLACE_TYPES[place.type];
  const status = placeOpenStatus(place, new Date(now));
  const fence = location.fix ? geofence(place, location.fix) : null;
  const hours = weekHours(place.hours, new Date(now));
  const state = stateFor(place);
  // The partner venue's rewards, if it has any (never dog parks).
  const venue = rewardsVenueFor(place, cafes);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View>
          <CafeImage uri={place.imageUrl} icon={type.icon} style={[styles.hero, { height: 230 + top }]} iconSize={46} label={`${placeLabel(place)} photo`} />
          <Pressable
            onPress={back}
            style={({ pressed }) => [styles.backButton, { top: top + 10 }, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Back to check in"
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
          </Pressable>
        </View>

        <View style={styles.body}>
          <View style={styles.infoCard}>
            <Text style={styles.typeLabel}>{placeLabel(place).toUpperCase()}</Text>
            <Text style={styles.name} accessibilityRole="header">{place.name}</Text>
            <View style={styles.pills}>
              <View style={[styles.pill, status.open ? styles.openPill : styles.closedPill]}>
                <Text style={[styles.pillText, status.open ? styles.openText : styles.closedText]}>{status.label}</Text>
              </View>
              {fence?.inside ? (
                <View style={[styles.pill, styles.herePill]}><Text style={[styles.pillText, styles.hereText]}>You're here</Text></View>
              ) : null}
            </View>
            {place.description ? <Text style={styles.description}>{place.description}</Text> : null}

            {place.address ? <InfoRow icon="location-outline" text={place.address} /> : null}
            <InfoRow
              icon="walk-outline"
              text={fence ? `${formatDistance(fence.meters)} away · ${walkingTime(fence.meters)}`
                : location.status === 'locating' ? 'Finding your distance…' : checkInLocationHelp(location.status)}
            />
            <InfoRow
              icon="radio-button-on-outline"
              text={place.type === 'dog_park'
                ? `Check-in area: ${place.label === 'Dog beach' ? 'on the beach' : 'inside the park'} (${place.radius} m from its centre)`
                : `Check-in area: within ${place.radius} m`}
            />
            <InfoRow icon="hourglass-outline" text={`Stay ${type.minutes} min to check in`} />
            {place.alwaysOpen ? <InfoRow icon="time-outline" text="Open 24 hours" /> : (
              <>
                <InfoRow icon="time-outline" text="Opening hours" />
                {hours.length ? (
                  <View style={styles.hours}>
                    {hours.map((h) => (
                      <View key={h.day} style={styles.hoursRow}>
                        <Text style={[styles.hoursText, h.today && styles.hoursToday]}>{h.day}</Text>
                        <Text style={[styles.hoursText, h.today && styles.hoursToday]}>{h.text}</Text>
                      </View>
                    ))}
                  </View>
                ) : <Text style={[styles.hoursText, styles.hours]}>Not listed yet</Text>}
              </>
            )}

            <Pressable
              onPress={() => openLink(directionsUrl(place))}
              style={({ pressed }) => [styles.directions, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Ionicons name="navigate-outline" size={18} color={COLORS.white} />
              <Text style={styles.directionsText}>Get directions</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Check in</Text>
          <Text style={styles.sectionHint}>+{CHECKIN_POINTS} pts, once a day at any place.</Text>
          <View style={styles.checkInCard}>
            <CheckInStatus
              place={place}
              state={state}
              statusLabel={status.label}
              checking={checking === place.id}
              message={message?.placeId === place.id ? message : null}
              onCheckIn={() => checkIn(place)}
            />
          </View>

          {/* Partner venues with rewards: go to its Rewards page to spend points. */}
          {venue ? (
            <Pressable
              onPress={() => navigation.navigate('Cafe', { cafeId: venue.id })}
              style={({ pressed }) => [styles.rewardsButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Claim a reward at ${venue.name}`}
            >
              <Ionicons name="gift-outline" size={18} color={COLORS.primary} />
              <Text style={styles.rewardsButtonText}>Claim a reward here</Text>
              <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function InfoRow({ icon, text }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={COLORS.primary} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.parchment },
  scroll: { paddingBottom: 36 },
  hero: { width: '100%' },
  backButton: {
    position: 'absolute', left: 16, width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(255, 252, 247, 0.92)', alignItems: 'center', justifyContent: 'center',
    shadowColor: COLORS.ink, shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  body: { paddingHorizontal: 20, marginTop: -26 },
  infoCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 20, gap: 4 },
  typeLabel: { color: COLORS.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  name: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 12, fontWeight: '800' },
  openPill: { backgroundColor: COLORS.successSoft },
  openText: { color: COLORS.successText },
  closedPill: { backgroundColor: COLORS.sand },
  closedText: { color: COLORS.muted },
  herePill: { backgroundColor: COLORS.secondarySoft },
  hereText: { color: COLORS.secondary },
  description: { color: COLORS.muted, fontSize: 14, lineHeight: 20, marginTop: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  infoText: { flex: 1, color: COLORS.ink, fontSize: 14, lineHeight: 19 },
  hours: { marginTop: 6, marginLeft: 28, gap: 3 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between' },
  hoursText: { color: COLORS.muted, fontSize: 13 },
  hoursToday: { color: COLORS.ink, fontWeight: '800' },
  directions: {
    marginTop: 16, minHeight: 46, borderRadius: 16, backgroundColor: COLORS.secondary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18,
  },
  directionsText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
  sectionTitle: { marginTop: 26, fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sectionHint: { marginTop: 4, marginBottom: 12, color: COLORS.muted, fontSize: 13, lineHeight: 18 },
  checkInCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 14, gap: 10 },
  rewardsButton: {
    marginTop: 12, minHeight: 50, borderRadius: 16, borderWidth: 2, borderColor: COLORS.primary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  rewardsButtonText: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  missing: { paddingHorizontal: 24, gap: 8 },
  missingTitle: { color: COLORS.ink, fontSize: 24, fontWeight: '800' },
  missingText: { color: COLORS.muted, fontSize: 15 },
});
