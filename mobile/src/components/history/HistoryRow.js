import { Pressable, StyleSheet, Text, View } from 'react-native';
import { placeLabel } from '../../services/places';
import { CHECKIN_LABELS, checkinStatusLabel } from '../../services/vetCouncilCheckins';
import { bonusLabel, formatDuration, formatHistoryTime } from '../../services/historyEntries';
import { COLORS } from '../../theme/colors';

// One row of the History list (from groupHistoryRows): a day heading, a walk, a
// bonus, a check-in (at a place, or vet/council) or a reward claim. Walks, places
// and claims waiting to be collected open their own page.
export default function HistoryRow({ item, places, navigation }) {
  if (item.type === 'date-heading') {
    return (
      <View style={styles.dateSection}>
        <Text accessibilityRole="header" style={styles.dateTitle}>
          {item.label}
        </Text>
        <View style={styles.dateLine} />
      </View>
    );
  }
  if (item.type === 'walk') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open walk details, ${formatHistoryTime(item.atMs)}, ${item.points} points`}
        onPress={() => navigation.navigate('WalkDetails', item.earlier ? { date: item.date } : { walkId: item.walkId })}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.row}>
          <Text style={styles.cardTitle}>{item.earlier ? 'Earlier walking' : 'Walk'}</Text>
          <Text style={styles.earned}>+{item.points} pts</Text>
        </View>
        {item.earlier ? (
          <Text style={styles.detail}>Walking recorded before walks were saved one by one</Text>
        ) : (
          <Text style={styles.detail}>
            Started: {formatHistoryTime(item.atMs)} · {formatDuration(item.seconds)}
          </Text>
        )}
        <Text style={styles.detail}>Distance: {Math.floor(item.meters).toLocaleString()} m</Text>
        <Text style={styles.link}>View details ›</Text>
      </Pressable>
    );
  }
  if (item.type === 'bonus') {
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.cardTitle}>{bonusLabel(item.bonusType)}</Text>
          <Text style={styles.earned}>+{item.points} pts</Text>
        </View>
        <Text style={styles.detail}>Date earned: {formatHistoryTime(item.atMs)}</Text>
      </View>
    );
  }
  if (item.type === 'checkin' && item.checkinType === 'venue_checkin') {
    // Where and when: opens the place's page.
    const place = places.find((pl) => pl.id === item.venueId);
    const kind = place ? placeLabel(place) : 'Place';
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${kind} check-in at ${place ? place.name : 'a place no longer listed'}, ${item.points} points`}
        disabled={!place}
        onPress={() => navigation.navigate('Place', { placeId: item.venueId })}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>{kind} check-in</Text>
            <Text style={styles.earned}>+{item.points} pts</Text>
          </View>
          <Text style={styles.detail}>Place: {place ? place.name : 'No longer listed'}</Text>
          {place?.address ? <Text style={styles.detail}>Address: {place.address}</Text> : null}
          <Text style={styles.detail}>Checked in: {formatHistoryTime(item.atMs)}</Text>
          {place ? <Text style={styles.link}>See place ›</Text> : null}
        </View>
      </Pressable>
    );
  }
  if (item.type === 'checkin') {
    const statusStyle =
      { approved: styles.statusApproved, rejected: styles.statusRejected }[item.status] || styles.statusPending;
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.cardTitle}>{CHECKIN_LABELS[item.checkinType] || 'Check-in'}</Text>
          {Number.isFinite(item.points) ? (
            <Text style={styles.earned}>+{item.points} pts</Text>
          ) : (
            <Text style={[styles.statusPill, statusStyle]}>{checkinStatusLabel(item.status)}</Text>
          )}
        </View>
        <Text style={styles.detail}>Sent: {formatHistoryTime(item.atMs)}</Text>
        <Text style={styles.detail}>Check-in code: {item.code}</Text>
        <Text style={styles.detail}>Your reference: {item.reference}</Text>
        <Text style={styles.detail}>
          Status: {checkinStatusLabel(item.status)}
          {item.status === 'approved' && !Number.isFinite(item.points) ? ' · adding points…' : ''}
        </Text>
        {/* When the team approved (or turned down) it: their reviewedAt, or else when the points were added. */}
        {item.status === 'approved' && Number.isFinite(item.reviewedAt ?? item.awardedAt) ? (
          <Text style={styles.detail}>Approved: {formatHistoryTime(item.reviewedAt ?? item.awardedAt)}</Text>
        ) : null}
        {item.status === 'rejected' && Number.isFinite(item.reviewedAt) ? (
          <Text style={styles.detail}>Reviewed: {formatHistoryTime(item.reviewedAt)}</Text>
        ) : null}
        {item.reviewNote ? <Text style={styles.detail}>Note: {item.reviewNote}</Text> : null}
      </View>
    );
  }
  const { claim } = item;
  const onHold = claim.status === 'ready' && claim.held === true;
  const cancelled = claim.status === 'cancelled';
  const card = (
    <View style={[styles.card, claim.status === 'ready' && styles.readyCard]}>
      <View style={styles.row}>
        <Text style={styles.cardTitle}>Reward claim</Text>
        {/* Points come off only once it's swiped as collected; until then they're on hold. */}
        {cancelled ? (
          <Text style={[styles.statusPill, styles.statusRejected]}>Cancelled</Text>
        ) : onHold ? (
          <Text style={styles.heldPoints}>{item.cost} pts on hold</Text>
        ) : (
          <Text style={styles.spent}>−{item.cost} pts</Text>
        )}
      </View>
      <Text style={styles.detail}>Date: {formatHistoryTime(item.atMs)}</Text>
      <Text style={styles.detail}>Merchant: {item.merchant}</Text>
      <Text style={styles.detail}>Reward: {item.item}</Text>
      <Text style={styles.detail}>Claim ID: {claim.claimId}</Text>
      <Text style={styles.detail}>
        Status:{' '}
        {claim.status === 'collected'
          ? 'Collected'
          : cancelled
            ? `Cancelled · ${claim.points} pts released`
            : 'Ready to collect'}
      </Text>
      {claim.status === 'collected' ? (
        claim.collectedAt ? (
          <Text style={styles.detail}>Collected: {formatHistoryTime(Date.parse(claim.collectedAt))}</Text>
        ) : null
      ) : cancelled ? (
        claim.cancelledAt ? (
          <Text style={styles.detail}>Cancelled: {formatHistoryTime(Date.parse(claim.cancelledAt))}</Text>
        ) : null
      ) : (
        <Text style={styles.link}>Tap to open · swipe to collect{onHold ? ' or cancel' : ''} ›</Text>
      )}
    </View>
  );
  if (claim.status !== 'ready') return card;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Collect ${item.item} from ${item.merchant}`}
      onPress={() => navigation.navigate('Rewards', { claimId: claim.claimId, openedAt: Date.now() })}
      style={({ pressed }) => pressed && styles.pressed}
    >
      {card}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dateSection: { marginTop: 12, marginBottom: 12 },
  dateTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  dateLine: { height: 1, backgroundColor: COLORS.border },
  card: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, marginBottom: 12 },
  readyCard: { borderWidth: 1, borderColor: COLORS.primaryBorder },
  pressed: { opacity: 0.78 },
  heldPoints: { color: COLORS.secondary, fontSize: 15, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
  cardTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: COLORS.ink },
  earned: { fontSize: 17, fontWeight: '800', color: COLORS.successText },
  spent: { fontSize: 17, fontWeight: '800', color: COLORS.primary },
  statusPill: {
    fontSize: 12,
    fontWeight: '800',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  statusPending: { color: COLORS.secondary, backgroundColor: COLORS.secondarySoft },
  statusApproved: { color: COLORS.successText, backgroundColor: COLORS.successSoft },
  statusRejected: { color: COLORS.primary, backgroundColor: COLORS.primarySoft },
  detail: { fontSize: 14, color: COLORS.ink, lineHeight: 22, flexShrink: 1 },
  link: { color: COLORS.primary, fontWeight: '700', fontSize: 14, marginTop: 4 },
});
