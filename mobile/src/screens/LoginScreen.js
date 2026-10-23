import { useRef, useState } from 'react';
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
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import VitailLogo from '../components/VitailLogo';
import LegalDocument from '../components/LegalDocument';
import { LEGAL_DOCS } from '../data/legal';
import { isValidEmail } from '../services/emailCheck';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';
import { formStyles, FormError } from '../components/FormField';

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
  // Signing up needs agreeing to the Terms and Privacy Policy; `legalDoc` is the one being read.
  const [agreed, setAgreed] = useState(false);
  const [legalDoc, setLegalDoc] = useState(null);
  const legalScroller = useRef(null);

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
    if (isSignup && !isValidEmail(email)) {
      setFormError('Please enter a valid email address, e.g. name@example.com.');
      return;
    }
    if (isSignup && !agreed) {
      setFormError('Please agree to the Terms and Conditions and Privacy Policy to create an account.');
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
      setFormNotice(
        `If an account exists for ${email.trim()}, we've emailed a link to reset your password. Check your inbox and spam folder.`,
      );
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
            <VitailLogo width={260} style={styles.logo} />
            {isReset || isSignup ? (
              <Text style={styles.brandSubtitle}>
                {isReset ? 'Reset your password' : 'Create an account to get started'}
              </Text>
            ) : null}
          </View>

          <View style={styles.card}>
            {formNotice ? (
              <View style={styles.noticeBanner} accessibilityLiveRegion="polite">
                <Text style={styles.noticeBannerText}>{formNotice}</Text>
              </View>
            ) : null}

            {formError ? <FormError message={formError} /> : null}

            {isReset ? (
              <Text style={styles.resetHelp}>
                Enter the email you signed up with and we'll send you a link to choose a new password.
              </Text>
            ) : null}

            {isSignup ? (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>NAME</Text>
                <TextInput
                  style={formStyles.input}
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
                style={formStyles.input}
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
                    style={formStyles.input}
                    placeholder="••••••••"
                    placeholderTextColor={COLORS.muted}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                  />
                  {!isSignup ? (
                    <Pressable
                      onPress={() => switchMode('reset')}
                      style={styles.forgotRow}
                      accessibilityRole="button"
                      hitSlop={8}
                    >
                      <Text style={styles.forgotText}>Forgot password?</Text>
                    </Pressable>
                  ) : null}
                </View>

                {isSignup ? (
                  <View style={styles.agreeRow}>
                    <Pressable
                      onPress={() => setAgreed((value) => !value)}
                      style={[styles.checkbox, agreed && styles.checkboxOn]}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: agreed }}
                      accessibilityLabel="I agree to the Terms and Conditions and Privacy Policy"
                      hitSlop={10}
                    >
                      {agreed ? <Ionicons name="checkmark" size={16} color={COLORS.white} /> : null}
                    </Pressable>
                    <Text style={styles.agreeText}>
                      I agree to the{' '}
                      <Text
                        style={styles.agreeLink}
                        onPress={() => setLegalDoc(LEGAL_DOCS.terms)}
                        accessibilityRole="link"
                      >
                        Terms and Conditions
                      </Text>{' '}
                      and{' '}
                      <Text
                        style={styles.agreeLink}
                        onPress={() => setLegalDoc(LEGAL_DOCS.privacy)}
                        accessibilityRole="link"
                      >
                        Privacy Policy
                      </Text>
                    </Text>
                  </View>
                ) : null}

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
      <Modal visible={!!legalDoc} animationType="slide" onRequestClose={() => setLegalDoc(null)}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
          <ScrollView ref={legalScroller} contentContainerStyle={styles.legalContent}>
            {legalDoc ? (
              <LegalDocument doc={legalDoc} scrollTo={(y) => legalScroller.current?.scrollTo({ y, animated: true })} />
            ) : null}
          </ScrollView>
          <Pressable
            onPress={() => setLegalDoc(null)}
            style={({ pressed }) => [styles.submitButton, styles.legalClose, pressed && styles.submitButtonPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.submitButtonText}>Close</Text>
          </Pressable>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  agreeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 14 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: COLORS.primary },
  agreeText: { flex: 1, color: COLORS.ink, fontSize: 14, lineHeight: 21 },
  agreeLink: { color: COLORS.primary, fontWeight: '800', textDecorationLine: 'underline' },
  legalContent: { padding: 22, paddingBottom: 24 },
  legalClose: { marginHorizontal: 22, marginBottom: 12 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  header: { alignItems: 'center', marginBottom: 28 },
  logo: { marginBottom: 18 },
  brandSubtitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 20,
    gap: 14,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },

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
