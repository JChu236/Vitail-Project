import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

// Pieces shared by the app's forms (sign-up and log in, dog setup and profile,
// your profile, the breed search).

// A labelled form field (label above its input). `error` turns the label
// copper to point at a field that needs fixing.
export default function FormField({ label, error, children }) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, error && styles.labelError]}>{label}</Text>
      {children}
    </View>
  );
}

// The red box at the top of a form explaining what went wrong.
export function FormError({ message }) {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

// The standard text input box.
export const formStyles = StyleSheet.create({
  input: {
    backgroundColor: COLORS.parchment,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.track,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.ink,
  },
});

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  labelError: { color: COLORS.copper },
  errorBox: {
    backgroundColor: COLORS.errorSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.copper,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  errorText: { color: COLORS.copper, fontSize: 13, fontWeight: '700' },
});
