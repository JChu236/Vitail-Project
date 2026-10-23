import { StyleSheet, View } from 'react-native';
import { COLORS } from '../theme/colors';

// A thin bar filled to `value` (0 to 1).
export default function ProgressBar({ value, color = COLORS.primary }) {
  const percentage = `${Math.min(Math.max(value, 0), 1) * 100}%`;

  return (
    <View
      style={styles.progressTrack}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(Math.max(value, 0), 1) * 100) }}
    >
      <View style={[styles.progressFill, { width: percentage, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  progressTrack: { height: 10, borderRadius: 10, backgroundColor: COLORS.track, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 10 },
});
