import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWalk } from '../context/WalkContext';
import { DAILY_CAP_METERS, walkingPoints } from '../services/walkMath';
import { bonusLabel, dayTimestamp } from '../services/historyEntries';
import { historyDay } from '../services/historyGroups';
import { COLORS } from '../theme/colors';

export default function WalkDetailsScreen({ route, navigation }) {
  const { walkDays, goalKmFor, pointRecords } = useWalk();
  const date = route.params?.date;
  const meters = walkDays[date] || 0;
  const goalKm = goalKmFor(date);
  const goalMet = meters >= goalKm * 1000;
  const bonuses = pointRecords.filter((record) => record.date === date && record.points > 0);
  const total = walkingPoints(meters) + bonuses.reduce((sum, record) => sum + record.points, 0);

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.link}>‹ History</Text>
        </Pressable>
        <Text style={styles.title}>Walk details</Text>
        {!meters ? (
          <Text style={styles.note}>No walking was recorded on this day.</Text>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.label}>DATE</Text>
              <Text style={styles.value}>{historyDay(dayTimestamp(date)).label}</Text>
              <Text style={styles.note}>All walks on this day are added together.</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.label}>DISTANCE</Text>
              <Text style={styles.distance}>{Math.floor(meters).toLocaleString()} m</Text>
              <Text style={styles.detail}>{(meters / 1000).toFixed(2)} km · earning cap {DAILY_CAP_METERS.toLocaleString()} m</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.label}>DAILY GOAL</Text>
              <Text style={styles.detail}>Goal: {goalKm} km</Text>
              <Text style={[styles.detail, goalMet && styles.done]}>{goalMet ? 'Goal complete' : `${Math.round((meters / (goalKm * 1000)) * 100)}% complete`}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.label}>POINTS</Text>
              <View style={styles.row}><Text style={styles.detail}>Walking</Text><Text style={styles.detail}>+{walkingPoints(meters)} pts</Text></View>
              {bonuses.map((record) => (
                <View key={record.id} style={styles.row}>
                  <Text style={styles.detail}>{bonusLabel(record.type)}</Text>
                  <Text style={styles.detail}>+{record.points} pts</Text>
                </View>
              ))}
              <Text style={styles.points}>+{total} pts</Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 20, paddingBottom: 32 },
  backButton: { minHeight: 44, justifyContent: 'center' },
  link: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.ink, marginBottom: 16 },
  card: { backgroundColor: COLORS.card, padding: 18, borderRadius: 18, marginBottom: 14 },
  label: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginBottom: 10 },
  value: { fontSize: 19, fontWeight: '700', color: COLORS.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  detail: { fontSize: 15, lineHeight: 24, color: COLORS.ink },
  done: { color: COLORS.successText, fontWeight: '700' },
  note: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginTop: 10 },
  distance: { fontSize: 30, fontWeight: '800', color: COLORS.ink },
  points: { fontSize: 26, fontWeight: '800', color: COLORS.primary, marginTop: 12 },
});
