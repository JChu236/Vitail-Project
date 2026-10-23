import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

// A labelled form field (label above its input), used by the dog forms.
// `error` turns the label copper to point at a field that needs fixing.
export default function FormField({ label, error, children }) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, error && styles.labelError]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  labelError: { color: COLORS.copper },
});
