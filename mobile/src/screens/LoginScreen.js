import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Ellipse } from 'react-native-svg';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';


function PawIcon({ size = 30, color = COLORS.white }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Ellipse cx={12} cy={17} rx={6} ry={4.6} fill={color} />
      <Ellipse cx={4.5} cy={10.5} rx={2.2} ry={2.8} fill={color} transform="rotate(-20 4.5 10.5)" />
      <Ellipse cx={9.2} cy={5.8} rx={2.1} ry={2.8} fill={color} transform="rotate(-10 9.2 5.8)" />
      <Ellipse cx={14.8} cy={5.8} rx={2.1} ry={2.8} fill={color} transform="rotate(10 14.8 5.8)" />
      <Ellipse cx={19.5} cy={10.5} rx={2.2} ry={2.8} fill={color} transform="rotate(20 19.5 10.5)" />
    </Svg>
  );
}

export default function LoginScreen() {
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'reset'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formNotice, setFormNotice] = useState(null);
  const [sendingReset, setSendingReset] = useState(false);

  const isSignup = mode === 'signup';
  const isReset = mode === 'reset';

  function switchMode(next) {
    setMode(next);
    setFormError(null);
    setFormNotice(null);
  }

  function toggleMode() {
    switchMode(isSignup ? 'login' : 'signup');
  }

  async function handleSubmit() {
    if (!email.trim() || !password) {
      setFormError('Please enter your email and password.');
      return;
    }
    if (isSignup && !name.trim()) {
      setFormError('Please tell us your name.');
      return;
    }

    setFormError(null);
    setFormNotice(null);
    setSubmitting(true);
    try {
      if (isSignup) {
        await signUp(email, password, name);
      } else {
        await signIn(email, password);
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // Reset view: emails a link to choose a new password.
  async function handleSendReset() {
    setFormNotice(null);
    if (!email.trim()) {
      setFormError('Please enter the email you signed up with.');
      return;
    }
    setFormError(null);
    setSendingReset(true);
    try {
      await resetPassword(email);
      setFormNotice(`If an account exists for ${email.trim()}, we've emailed a link to reset your password. Check your inbox and spam folder.`);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSendingReset(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.brandBadge}>
              <PawIcon />
            </View>
            <Text style={styles.brandTitle}>Vitail</Text>
            <Text style={styles.brandSubtitle}>
              {isReset ? 'Reset your password' : isSignup ? 'Create an account to get started' : 'Welcome back'}
            </Text>
          </View>

          <View style={styles.card}>
            {formNotice ? (
              <View style={styles.noticeBanner} accessibilityLiveRegion="polite">
                <Text style={styles.noticeBannerText}>{formNotice}</Text>
              </View>
            ) : null}

            {formError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{formError}</Text>
              </View>
            ) : null}

            {isReset ? (
              <Text style={styles.resetHelp}>
                Enter the email you signed up with and we'll send you a link to choose a new password.
              </Text>
            ) : null}

            {isSignup ? (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>NAME</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Your name"
                  placeholderTextColor={COLORS.muted}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  returnKeyType="next"
                />
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>EMAIL</Text>
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={COLORS.muted}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                returnKeyType={isReset ? 'send' : 'next'}
                onSubmitEditing={isReset ? handleSendReset : undefined}
              />
            </View>

            {isReset ? (
              <>
                <Pressable
                  style={({ pressed }) => [
                    styles.submitButton,
                    pressed && styles.submitButtonPressed,
                    sendingReset && styles.submitButtonDisabled,
                  ]}
                  onPress={handleSendReset}
                  disabled={sendingReset}
                  accessibilityRole="button"
                >
                  {sendingReset ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <Text style={styles.submitButtonText}>Send reset link</Text>
                  )}
                </Pressable>
                <Pressable onPress={() => switchMode('login')} style={styles.toggleRow} accessibilityRole="button">
                  <Text style={styles.toggleLink}>Back to log in</Text>
                </Pressable>
              </>
            ) : (
            <>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>PASSWORD</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={COLORS.muted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
              />
              {!isSignup ? (
                <Pressable onPress={() => switchMode('reset')} style={styles.forgotRow} accessibilityRole="button" hitSlop={8}>
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.submitButton,
                pressed && styles.submitButtonPressed,
                submitting && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={submitting}
              accessibilityRole="button"
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.submitButtonText}>{isSignup ? 'Sign Up' : 'Log In'}</Text>
              )}
            </Pressable>

            <Pressable onPress={toggleMode} style={styles.toggleRow} accessibilityRole="button">
              <Text style={styles.toggleText}>
                {isSignup ? 'Already have an account? ' : "Don't have an account? "}
                <Text style={styles.toggleLink}>{isSignup ? 'Log in' : 'Sign up'}</Text>
              </Text>
            </Pressable>
            </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  header: { alignItems: 'center', marginBottom: 28 },
  brandBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandTitle: { color: COLORS.ink, fontSize: 28, fontWeight: '800' },
  brandSubtitle: { color: COLORS.muted, fontSize: 14, marginTop: 4 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 20,
    gap: 14,
    shadowColor: '#51483C',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },

  errorBanner: {
    backgroundColor: '#FBE7E2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.copper,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  errorBannerText: { color: COLORS.copper, fontSize: 13, fontWeight: '700' },
  noticeBanner: {
    backgroundColor: COLORS.successSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.success,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  noticeBannerText: { color: COLORS.successText, fontSize: 13, fontWeight: '700' },
  forgotRow: { alignSelf: 'flex-end', marginTop: 2 },
  resetHelp: { color: COLORS.muted, fontSize: 14, lineHeight: 20 },
  forgotText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },

  field: { gap: 6 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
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

  submitButton: {
    minHeight: 58,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  submitButtonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  submitButtonDisabled: { opacity: 0.7 },
  submitButtonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },

  toggleRow: { alignItems: 'center', marginTop: 4 },
  toggleText: { color: COLORS.muted, fontSize: 13 },
  toggleLink: { color: COLORS.primary, fontWeight: '800' },
});
