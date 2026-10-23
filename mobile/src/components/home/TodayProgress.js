import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useWalk } from '../../context/WalkContext';
import { COLORS } from '../../theme/colors';

// "Today's Progress" on Home: today's points from walking, the daily goal and a
// place check-in, plus any vet/council or streak bonus (counted separately).
export default function TodayProgress() {
  const {
    dailyMeters,
    dailyPoints,
    dailyGoalKm: dailyGoal,
    todayActive: goalComplete,
    dailyActivityPoints,
    dailyVerificationPoints,
    dailyGoalPoints,
    dailyCheckInPoints,
    dailyStreakBonusPoints,
  } = useWalk();
  const walkedKm = dailyMeters / 1000;
  const goalProgress = walkedKm / dailyGoal;

  return (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionTitle}>Today's Progress</Text>
      <Text style={styles.helperText}>Daily Activity: {dailyActivityPoints} / 72 pts</Text>
      {dailyVerificationPoints > 0 ? (
        <Text style={styles.helperText}>Verification rewards: +{dailyVerificationPoints} pts (separate)</Text>
      ) : null}
      {dailyStreakBonusPoints > 0 ? (
        <Text style={styles.helperText}>Streak bonus: +{dailyStreakBonusPoints} pts (separate)</Text>
      ) : null}
      <View style={styles.activityRow}>
        <View style={[styles.activityIcon, styles.activityIconPrimary]}>
          <Ionicons name="paw" size={20} color={COLORS.primary} />
        </View>
        <View style={styles.activityCopy}>
          <Text style={styles.activityTitle}>Walking</Text>
          <Text style={styles.activityCaption}>{Math.floor(dailyMeters).toLocaleString()} m recorded</Text>
        </View>
        <Text style={styles.activityPoints}>{dailyPoints} / 40 pts</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.activityRow}>
        <View style={[styles.activityIcon, styles.activityIconPrimary]}>
          <Ionicons name="flag" size={20} color={COLORS.primary} />
        </View>
        <View style={styles.activityCopy}>
          <Text style={styles.activityTitle}>Daily Goal</Text>
          <Text style={styles.activityCaption}>
            {goalComplete
              ? 'Goal complete'
              : `${walkedKm.toFixed(2)} / ${Number(dailyGoal.toFixed(2))} km · +20 pts when done`}
          </Text>
        </View>
        <Text style={[styles.activityPoints, !dailyGoalPoints && styles.activityPending]}>
          {dailyGoalPoints ? '+20 pts' : `${Math.min(100, Math.round(goalProgress * 100))}%`}
        </Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.activityRow}>
        <View style={[styles.activityIcon, styles.activityIconSecondary]}>
          <Ionicons name="location" size={20} color={COLORS.secondary} />
        </View>
        <View style={styles.activityCopy}>
          <Text style={styles.activityTitle}>Venue Check-in</Text>
          <Text style={styles.activityCaption}>Verified geofence · once per day</Text>
        </View>
        <Text style={styles.activityPoints}>{dailyCheckInPoints} / 12 pts</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 19 },
  sectionTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  helperText: { color: COLORS.muted, fontSize: 12, marginTop: 9 },
  activityRow: { flexDirection: 'row', alignItems: 'center', marginTop: 15 },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  activityIconPrimary: { backgroundColor: COLORS.primarySoft },
  activityIconSecondary: { backgroundColor: COLORS.secondarySoft },
  activityCopy: { flex: 1 },
  activityTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  activityCaption: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  activityPoints: { color: COLORS.secondary, fontSize: 13, fontWeight: '800' },
  activityPending: { color: COLORS.primary },
  divider: { height: 1, backgroundColor: COLORS.divider, marginTop: 15, marginLeft: 51 },
});
