import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWalk } from '../context/WalkContext';
import { formatElapsedTime, validCoordinate } from '../services/walkMath';
import { formatHistoryTime, locationLabel } from '../services/pointsLedger';
import { resolveWalkPlace } from '../services/walkPlace';
import WalkMap from '../components/WalkMap';

export default function WalkDetailsScreen({ route, navigation }) {
  const { history } = useWalk();
  const item = history.find((entry) => entry.id === route.params?.walkId && entry.type === 'walk');
  const location = item && !item.detailsDeleted ? item.location : null;
  const [place, setPlace] = useState({ status: 'loading', name: null });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setPlace({ status: 'loading', name: null });
    resolveWalkPlace(location).then((result) => { if (active) setPlace(result); });
    return () => { active = false; };
  }, [location?.latitude, location?.longitude, retry]);

  const title = place.status === 'named' ? place.name
    : place.status === 'loading' ? 'Finding place name…'
      : place.status === 'unnamed' ? locationLabel(location)
        : place.status === 'error' ? 'Place name could not be loaded.' : 'Location was not recorded.';
  return <SafeAreaView style={styles.page}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backButton}><Text style={styles.link}>‹ History</Text></Pressable>
    <Text style={styles.title}>Walk details</Text>
    {!item || item.detailsDeleted ? <Text style={styles.note}>Walk details are no longer available. The dated points transaction remains in History.</Text> : <>
      <View style={styles.card}>
        <Text style={styles.label}>WALK START LOCATION</Text>
        <Text style={styles.place}>{title}</Text>
        {place.status === 'error' ? <Pressable accessibilityRole="button" onPress={() => setRetry((value) => value + 1)} style={styles.backButton}><Text style={styles.link}>Retry place lookup</Text></Pressable> : null}
        {place.status === 'unnamed' ? <Text style={styles.note}>No nearby place name was found; coordinates are shown instead.</Text> : null}
        {validCoordinate(location) ? <WalkMap position={location} height={220} /> : null}
        <Text style={styles.note}>Start point recorded by GPS. Place names: OpenStreetMap / Photon.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>TIME</Text>
        <Text style={styles.detail}>Start: {formatHistoryTime(item.startedAt)}</Text>
        <Text style={styles.detail}>End: {formatHistoryTime(item.endedAt)}</Text>
        <Text style={styles.detail}>Active duration: {formatElapsedTime(item.seconds)}</Text>
        <Text style={styles.note}>Device timezone. Pauses are excluded from active duration.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>DISTANCE & POINTS</Text>
        <Text style={styles.distance}>{item.meters.toLocaleString(undefined, { maximumFractionDigits: 1 })} m</Text>
        <Text style={styles.detail}>{(item.meters / 1000).toFixed(3)} km</Text>
        <Text style={styles.points}>+{item.points} pts</Text>
      </View>
    </>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F0EEE9' }, content: { padding: 20, paddingBottom: 32 },
  backButton: { minHeight: 44, justifyContent: 'center' }, link: { color: '#0F4C81', fontSize: 16, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800', color: '#263238', marginBottom: 16 }, card: { backgroundColor: '#FFFCF7', padding: 18, borderRadius: 18, marginBottom: 14 },
  label: { color: '#687078', fontSize: 12, fontWeight: '700', marginBottom: 10 }, place: { fontSize: 19, fontWeight: '700', color: '#263238', marginBottom: 14, lineHeight: 26 },
  detail: { fontSize: 15, lineHeight: 24, color: '#263238' }, note: { color: '#687078', fontSize: 12, lineHeight: 18, marginTop: 10 },
  distance: { fontSize: 30, fontWeight: '800', color: '#263238' }, points: { fontSize: 26, fontWeight: '800', color: '#0F4C81', marginTop: 12 },
});
