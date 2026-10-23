import { Pressable, StyleSheet, Text } from 'react-native';
import { COLORS } from '../theme/colors';

// The "‹ Back" link at the top of a page (or "‹ History" etc. with `label`).
export default function BackLink({ label = 'Back', onPress, style }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, style]} hitSlop={8}>
      <Text style={styles.text}>‹ {label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  text: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
});
