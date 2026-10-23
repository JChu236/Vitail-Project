import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

// "Show closer" / "Show further" for the paged lists nearest first (Rewards and
// Check in). `direction` is 'up' or 'down', for the arrow.
export default function ShowMoreButton({ label, direction, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      <Text style={styles.text}>{label}</Text>
      <Ionicons name={direction === 'up' ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
    marginBottom: 12,
  },
  text: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  pressed: { opacity: 0.8 },
});
