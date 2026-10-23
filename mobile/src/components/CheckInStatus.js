import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CHECKIN_POINTS, formatRemaining } from '../services/places';
import { formatDistance } from '../services/rewardDistance';
import { COLORS } from '../theme/colors';

// Where a place's check-in is up to (from usePlaceCheckIn's stateFor): how far
// away, a countdown while staying, the Check in button, or done for today.
export default function CheckInStatus({ place, state, statusLabel, checking, message, onCheckIn }) {
  return (
    <>
      {state.kind === 'done' ? (
        <View style={[styles.box, styles.done]}>
          <Ionicons name="checkmark-circle" size={18} color={COLORS.successText} />
          <Text style={styles.doneText}>Checked in today · +{CHECKIN_POINTS} pts</Text>
        </View>
      ) : state.kind === 'used' ? (
        <Text style={styles.muted}>You've checked in somewhere today. Come back tomorrow.</Text>
      ) : state.kind === 'closed' ? (
        <Text style={styles.muted}>{statusLabel}</Text>
      ) : state.kind === 'away' ? (
        <Text style={styles.muted}>
          {state.imprecise
            ? 'Waiting for a more precise location…'
            : state.meters == null
              ? 'Get closer to check in.'
              : `You're ${formatDistance(state.meters)} away. Get closer to check in.`}
        </Text>
      ) : state.kind === 'waiting' ? (
        <View style={styles.waiting} accessibilityLiveRegion="polite">
          <Text style={styles.waitingText}>
            You're here · <Text style={styles.waitingTime}>{formatRemaining(state.remainingMs)}</Text> until you can
            check in
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(state.progress * 100)}%` }]} />
          </View>
        </View>
      ) : (
        <Pressable
          onPress={onCheckIn}
          disabled={checking}
          style={({ pressed }) => [styles.button, (pressed || checking) && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Check in at ${place.name}, ${CHECKIN_POINTS} points`}
        >
          <Ionicons name="location" size={18} color={COLORS.white} />
          <Text style={styles.buttonText}>{checking ? 'Checking in…' : `Check in · +${CHECKIN_POINTS} pts`}</Text>
        </Pressable>
      )}
      {message ? (
        <Text style={[styles.message, message.ok && styles.messageOk]} accessibilityLiveRegion="polite">
          {message.text}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  muted: { color: COLORS.muted, fontSize: 13, lineHeight: 18 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  done: { backgroundColor: COLORS.successSoft },
  doneText: { color: COLORS.successText, fontSize: 14, fontWeight: '800' },
  waiting: {
    backgroundColor: COLORS.secondarySoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  waitingText: { color: COLORS.ink, fontSize: 14 },
  waitingTime: { color: COLORS.secondary, fontWeight: '800' },
  track: { height: 6, borderRadius: 3, backgroundColor: COLORS.white, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.secondary },
  button: {
    minHeight: 46,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
  message: { color: COLORS.primary, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  messageOk: { color: COLORS.successText },
  pressed: { opacity: 0.75 },
});
