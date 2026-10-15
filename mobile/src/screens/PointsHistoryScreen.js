import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DogAvatarButton from '../components/DogAvatarButton';

const COLORS = {
  parchment: '#F0EEE9',
  ink: '#263238',
  muted: '#687078',
};

// Placeholder — points history (list of point-earning/redeeming events) to be
// built later.
export default function PointsHistoryScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>Points History</Text>
        <DogAvatarButton />
      </View>
      <View style={styles.content}>
        <Text style={styles.subtitle}>Coming soon</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  title: { flex: 1, color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  subtitle: { color: COLORS.muted, fontSize: 14 },
});
