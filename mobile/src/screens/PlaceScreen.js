import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import {
  DirectionsButton,
  InfoRow,
  OpeningHours,
  PlaceHero,
  PlaceNotFound,
  StatusPills,
  placeStyles,
} from '../components/PlaceDetails';
import CheckInStatus from '../components/CheckInStatus';
import usePlaces from '../hooks/usePlaces';
import useCafes from '../hooks/useCafes';
import useCurrentFix from '../hooks/useCurrentFix';
import usePlaceCheckIn, { checkInLocationHelp } from '../hooks/usePlaceCheckIn';
import { directionsUrl, placeOpenStatus, walkingTime, weekHours } from '../services/cafes';
import { CHECKIN_POINTS, PLACE_TYPES, geofence, placeLabel, rewardsVenueFor } from '../services/places';
import { formatDistance } from '../services/rewardDistance';
import { COLORS } from '../theme/colors';

// One check-in place (dog park, restaurant or cafe): photo, details, hours,
// directions, and its check-in. The timer starts by itself when the user is
// inside its area (PlaceVisitsContext); after the minimum stay they check in here.
export default function PlaceScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { places } = usePlaces();
  const { cafes } = useCafes();
  const place = places.find((p) => p.id === route.params?.placeId) || null;
  const location = useCurrentFix(10000);
  const { now, stateFor, checkIn, checking, message } = usePlaceCheckIn(location);

  const back = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('CheckIns'));

  if (!place) {
    return (
      <PlaceNotFound
        title="Place not found"
        text="This place may no longer be listed."
        backLabel="Back to check in"
        onBack={back}
      />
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
    <View style={placeStyles.screen}>
      <ScrollView contentContainerStyle={placeStyles.scroll} showsVerticalScrollIndicator={false}>
        <PlaceHero
          imageUrl={place.imageUrl}
          icon={type.icon}
          photoLabel={`${placeLabel(place)} photo`}
          backLabel="Back to check in"
          onBack={back}
        />

        <View style={placeStyles.body}>
          <View style={placeStyles.infoCard}>
            <Text style={styles.typeLabel}>{placeLabel(place).toUpperCase()}</Text>
            <Text style={placeStyles.name} accessibilityRole="header">
              {place.name}
            </Text>
            <StatusPills status={status} here={fence?.inside} />
            {place.description ? <Text style={placeStyles.description}>{place.description}</Text> : null}

            {place.address ? <InfoRow icon="location-outline" text={place.address} /> : null}
            <InfoRow
              icon="walk-outline"
              text={
                fence
                  ? `${formatDistance(fence.meters)} away · ${walkingTime(fence.meters)}`
                  : location.status === 'locating'
                    ? 'Finding your distance…'
                    : checkInLocationHelp(location.status)
              }
            />
            <InfoRow
              icon="radio-button-on-outline"
              text={
                place.type === 'dog_park'
                  ? `Check-in area: ${place.label === 'Dog beach' ? 'on the beach' : 'inside the park'} (${place.radius} m from its centre)`
                  : `Check-in area: within ${place.radius} m`
              }
            />
            <InfoRow icon="hourglass-outline" text={`Stay ${type.minutes} min to check in`} />
            {place.alwaysOpen ? (
              <InfoRow icon="time-outline" text="Open 24 hours" />
            ) : (
              <>
                <InfoRow icon="time-outline" text="Opening hours" />
                <OpeningHours hours={hours} />
              </>
            )}

            <DirectionsButton url={directionsUrl(place)} />
          </View>

          <Text style={placeStyles.sectionTitle}>Check in</Text>
          <Text style={placeStyles.sectionHint}>+{CHECKIN_POINTS} pts, once a day at any place.</Text>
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

const styles = StyleSheet.create({
  typeLabel: { color: COLORS.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  checkInCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 14, gap: 10 },
  rewardsButton: {
    marginTop: 12,
    minHeight: 50,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  rewardsButtonText: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  pressed: { opacity: 0.8 },
});
