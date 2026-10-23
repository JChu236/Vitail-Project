import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PlacePhoto from '../PlacePhoto';
import { formatDistance } from '../../services/rewardDistance';
import { venueIcon } from '../../services/cafes';
import { COLORS } from '../../theme/colors';

// One partner venue in the rewards list: photo, name, distance, open now, and
// its cheapest reward. `cafe` comes from cafesByDistance (with status and proximity).
export default function VenueCard({ cafe, onPress }) {
  const { status } = cafe;
  const cheapest = cafe.rewards.length ? Math.min(...cafe.rewards.map((r) => r.points)) : null;
  return (
    <Pressable
      style={({ pressed }) => [styles.cafeCard, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${cafe.name}${cafe.proximity ? `, ${formatDistance(cafe.proximity.meters)} away` : ''}, see rewards`}
    >
      <PlacePhoto uri={cafe.imageUrl} icon={venueIcon(cafe)} style={styles.cafeThumb} iconSize={24} />
      <View style={styles.cafeCopy}>
        <View style={styles.cafeTitleRow}>
          <Text style={styles.cafeName} numberOfLines={1}>
            {cafe.name}
          </Text>
          {cafe.proximity?.near ? (
            <View style={styles.herePill}>
              <Text style={styles.herePillText}>You're here</Text>
            </View>
          ) : null}
        </View>
        {cafe.address ? (
          <Text style={styles.cafeAddress} numberOfLines={1}>
            {cafe.address}
          </Text>
        ) : null}
        <Text style={styles.distance} numberOfLines={1}>
          {cafe.proximity ? `${formatDistance(cafe.proximity.meters)} away` : 'Distance unknown'}
          {' · '}
          <Text style={status.open ? styles.openNow : null}>
            {status.open ? 'Open now' : status.open === false ? 'Closed' : 'Hours not listed'}
          </Text>
        </Text>
        {cheapest !== null ? (
          <Text style={styles.cafeRewards}>
            {cafe.rewards.length} {cafe.rewards.length === 1 ? 'reward' : 'rewards'} · from {cheapest} pts
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={22} color={COLORS.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cafeThumb: {
    width: 60,
    height: 60,
    borderRadius: 14,
  },
  cafeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cafeAddress: {
    marginTop: 3,
    fontSize: 13,
    color: COLORS.muted,
  },
  openNow: {
    color: COLORS.successText,
    fontWeight: '700',
  },
  cafeRewards: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  cafeCopy: {
    flex: 1,
  },
  herePill: {
    backgroundColor: COLORS.successSoft,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  herePillText: {
    color: COLORS.successText,
    fontSize: 12,
    fontWeight: '800',
  },
  cafeCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cafeName: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
  },
  distance: {
    marginTop: 3,
    fontSize: 13,
    color: COLORS.muted,
  },
  pressed: {
    opacity: 0.8,
  },
});
