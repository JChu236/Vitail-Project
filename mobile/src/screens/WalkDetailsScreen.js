import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWalk } from '../context/WalkContext';
import { DAILY_CAP_METERS, walkingPoints } from '../services/walkMath';
import {
  bonusLabel,
  buildHistoryEntries,
  dayTimestamp,
  formatDuration,
  formatHistoryTime,
} from '../services/historyEntries';
import { historyDay } from '../services/historyGroups';
import { COLORS } from '../theme/colors';
import BackLink from '../components/BackLink';

// Opened from History with either { walkId } for one saved walk, or { date } for
// walking recorded before walks were saved one by one ("Earlier walking").
// "+1 pt", "+12 pts".
const pts = (n) => `+${n} ${n === 1 ? 'pt' : 'pts'}`;

export default function WalkDetailsScreen({ route, navigation }) {
  const { walkDays, walks, goalKmFor, pointRecords } = useWalk();
  const walkId = route.params?.walkId;
  const entries = buildHistoryEntries({ walkDays, walks });
  const walk = walkId ? entries.find((entry) => entry.walkId === walkId) : null;
  const date = walk ? walk.date : route.params?.date;
  const dayMeters = walkDays[date] || 0;
  const goalKm = goalKmFor(date);
  const goalMet = dayMeters >= goalKm * 1000;
  const bonuses = pointRecords.filter((record) => record.date === date && record.points > 0);
  const earlier = !walk ? entries.find((entry) => entry.earlier && entry.date === date) : null;

  const back = <BackLink label="History" onPress={() => navigation.goBack()} />;

  if (!walk && !earlier && !dayMeters) {
    return (
      <SafeAreaView style={styles.page}>
        <ScrollView contentContainerStyle={styles.content}>
          {back}
          <Text style={styles.title}>Walk details</Text>
          <Text style={styles.note}>This walk couldn't be found.</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        {back}
        <Text style={styles.title}>{walk ? 'Walk details' : 'Earlier walking'}</Text>

        <View style={styles.card}>
          <Text style={styles.label}>{walk ? 'WHEN' : 'DATE'}</Text>
          <Text style={styles.value}>{historyDay(walk ? walk.atMs : dayTimestamp(date)).label}</Text>
          {walk ? (
            <>
              <Text style={styles.detail}>Started {formatHistoryTime(walk.atMs)}</Text>
              <Text style={styles.detail}>Finished {formatHistoryTime(walk.endedAt)}</Text>
            </>
          ) : (
            <Text style={styles.note}>
              Walking recorded before walks were saved one by one, added together for the day.
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>{walk ? 'THIS WALK' : 'DISTANCE'}</Text>
          <Text style={styles.distance}>
            {Math.floor((walk || earlier || { meters: dayMeters }).meters).toLocaleString()} m
          </Text>
          {walk ? (
            <>
              <View style={styles.row}>
                <Text style={[styles.detail, styles.rowLabel]}>Active time</Text>
                <Text style={styles.detail}>{formatDuration(walk.seconds)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={[styles.detail, styles.rowLabel]}>Steps</Text>
                <Text style={styles.detail}>{(walk.steps || 0).toLocaleString()}</Text>
              </View>
            </>
          ) : null}
          <View style={styles.row}>
            <Text style={[styles.detail, styles.rowLabel]}>Points</Text>
            <Text style={[styles.detail, styles.walkPoints]} numberOfLines={1}>
              {pts((walk || earlier || { points: walkingPoints(dayMeters) }).points)}
            </Text>
          </View>
          <Text style={styles.note}>
            {walk ? "Active time doesn't include pauses. " : ''}Walking earns 8 points per km, up to{' '}
            {DAILY_CAP_METERS.toLocaleString()} m ({walkingPoints(DAILY_CAP_METERS)} pts) a day.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>DAY STATISTICS</Text>
          <View style={styles.row}>
            <Text style={[styles.detail, styles.rowLabel]}>All walking</Text>
            <Text style={styles.detail}>
              {Math.floor(dayMeters).toLocaleString()} m · {pts(walkingPoints(dayMeters))}
            </Text>
          </View>
          {bonuses.map((record) => (
            <View key={record.id} style={styles.row}>
              <Text style={[styles.detail, styles.rowLabel]}>{bonusLabel(record.type)}</Text>
              <Text style={styles.detail}>{pts(record.points)}</Text>
            </View>
          ))}
          <Text style={[styles.detail, goalMet && styles.done]}>
            Daily goal ({goalKm} km): {goalMet ? 'complete' : `${Math.round((dayMeters / (goalKm * 1000)) * 100)}%`}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 20, paddingBottom: 32 },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.ink, marginBottom: 16 },
  card: { backgroundColor: COLORS.card, padding: 18, borderRadius: 18, marginBottom: 14 },
  label: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginBottom: 10 },
  value: { fontSize: 19, fontWeight: '700', color: COLORS.ink, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  // Takes the free space, so Android never cuts a label short (it showed "This" for "This walk").
  rowLabel: { flex: 1 },
  detail: { fontSize: 15, lineHeight: 24, color: COLORS.ink },
  done: { color: COLORS.successText, fontWeight: '700' },
  note: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginTop: 8 },
  distance: { fontSize: 30, fontWeight: '800', color: COLORS.ink, marginBottom: 6 },
  // Never wraps or gets squeezed: the label beside it takes what's left.
  walkPoints: { color: COLORS.primary, fontWeight: '800', flexShrink: 0 },
});
