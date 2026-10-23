import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

// The round ✕ at the top right of a page opened on top of the tabs
// (Dog profile, Edit profile).
export default function CloseButton({ onPress, accessibilityLabel, disabled }) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        <Text style={styles.text}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'flex-end', marginTop: -16 },
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  text: { color: COLORS.muted, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.75 },
});
