import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

const MIN_LENGTH = 6;

export default function ChangePasswordScreen({ navigation }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  // Which fields are showing their password (eye button on the right of each).
  const [shown, setShown] = useState({});

  async function save() {
    if (!current || !next || !confirm) return setError('Please fill in all three fields.');
    if (next.length < MIN_LENGTH) return setError(`Your new password needs at least ${MIN_LENGTH} characters.`);
    if (next !== confirm) return setError("The new passwords don't match.");
    if (next === current) return setError('Your new password must be different from the current one.');
    setError(null);
    setSaving(true);
    try {
      await changePassword(current, next);
      setDone(true);
      setCurrent(''); setNext(''); setConfirm('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.closeRow}>
            <Pressable onPress={() => navigation.goBack()} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close change password">
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>
          <Text style={styles.title}>Change password</Text>
          <Text style={styles.subtitle}>Enter your current password, then choose a new one.</Text>

          <View style={styles.card}>
            {done ? (
              <View style={styles.successBanner} accessibilityLiveRegion="polite">
                <Text style={styles.successText}>Your password has been changed.</Text>
              </View>
            ) : null}
            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {[
              ['CURRENT PASSWORD', current, setCurrent],
              ['NEW PASSWORD', next, setNext],
              ['CONFIRM NEW PASSWORD', confirm, setConfirm],
            ].map(([label, value, setValue]) => (
              <View key={label} style={styles.field}>
                <Text style={styles.fieldLabel}>{label}</Text>
                <View style={styles.passwordRow}>
                  <TextInput
                    style={[styles.input, styles.passwordInput]}
                    value={value}
                    onChangeText={(text) => { setValue(text); setDone(false); }}
                    secureTextEntry={!shown[label]}
                    autoCapitalize="none"
                    autoCorrect={false}
                    accessibilityLabel={label.toLowerCase()}
                  />
                  <Pressable
                    onPress={() => setShown((prev) => ({ ...prev, [label]: !prev[label] }))}
                    style={styles.eyeBtn}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`${shown[label] ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
                  >
                    <Ionicons name={shown[label] ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.muted} />
                  </Pressable>
                </View>
              </View>
            ))}

            <Pressable
              style={({ pressed }) => [styles.button, pressed && styles.pressed, saving && styles.disabled]}
              onPress={save}
              disabled={saving}
              accessibilityRole="button"
            >
              {saving ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.buttonText}>Change password</Text>}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export const accountStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { paddingHorizontal: 20, paddingTop: 32, paddingBottom: 32, gap: 14 },
  closeRow: { alignItems: 'flex-end', marginTop: -16 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.card, alignItems: 'center', justifyContent: 'center' },
  closeBtnText: { color: COLORS.muted, fontSize: 16, fontWeight: '800' },
  title: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 15, marginTop: -6 },
  card: { backgroundColor: COLORS.card, borderRadius: 22, padding: 19, gap: 14 },
  field: { gap: 6 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  input: {
    backgroundColor: COLORS.parchment, borderRadius: 14, borderWidth: 1, borderColor: COLORS.track,
    paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: COLORS.ink,
  },
  passwordRow: { justifyContent: 'center' },
  passwordInput: { paddingRight: 46 },
  eyeBtn: { position: 'absolute', right: 6, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  errorBanner: { backgroundColor: COLORS.primarySoft, borderRadius: 14, borderWidth: 1, borderColor: COLORS.primary, padding: 12 },
  errorText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
  successBanner: { backgroundColor: COLORS.successSoft, borderRadius: 14, borderWidth: 1, borderColor: COLORS.success, padding: 12 },
  successText: { color: COLORS.successText, fontSize: 13, fontWeight: '700' },
  button: { minHeight: 54, borderRadius: 18, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  buttonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.55 },
});
const styles = accountStyles;
