import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';
import { accountStyles } from '../theme/accountStyles';
import CloseButton from '../components/CloseButton';
import { FormError, formStyles } from '../components/FormField';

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
      setCurrent('');
      setNext('');
      setConfirm('');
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
          <CloseButton onPress={() => navigation.goBack()} accessibilityLabel="Close change password" />
          <Text style={styles.title}>Change password</Text>
          <Text style={styles.subtitle}>Enter your current password, then choose a new one.</Text>

          <View style={styles.card}>
            {done ? (
              <View style={styles.successBanner} accessibilityLiveRegion="polite">
                <Text style={styles.successText}>Your password has been changed.</Text>
              </View>
            ) : null}
            {error ? <FormError message={error} /> : null}

            {[
              ['CURRENT PASSWORD', current, setCurrent],
              ['NEW PASSWORD', next, setNext],
              ['CONFIRM NEW PASSWORD', confirm, setConfirm],
            ].map(([label, value, setValue]) => (
              <View key={label} style={styles.field}>
                <Text style={styles.fieldLabel}>{label}</Text>
                <View style={styles.passwordRow}>
                  <TextInput
                    style={[formStyles.input, styles.passwordInput]}
                    value={value}
                    onChangeText={(text) => {
                      setValue(text);
                      setDone(false);
                    }}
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
              {saving ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.buttonText}>Change password</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = accountStyles;
