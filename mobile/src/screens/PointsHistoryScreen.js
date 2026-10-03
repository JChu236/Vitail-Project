import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
      <View style={styles.content}>
        <Text style={styles.title}>Points History</Text>
        <Text style={styles.subtitle}>Coming soon</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 6 },
  title: { color: COLORS.ink, fontSize: 22, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 14 },
});
