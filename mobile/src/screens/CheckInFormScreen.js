import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useWalk } from '../context/WalkContext';
import SwipeToConfirm from '../components/SwipeToConfirm';
import { CHECKIN_TYPES, nextCheckinLabel, normalizeReference, validReference } from '../services/vetCouncilCheckins';
import { COLORS } from '../theme/colors';
import BackLink from '../components/BackLink';

// Vet check-up or council registration: the owner types the reference number
// from their vet or council and swipes to send it for the team to check.
export default function CheckInFormScreen({ navigation, route }) {
  const type = route.params?.type;
  const info = CHECKIN_TYPES[type];
  const { submitCheckin, checkinBlockReason, nextCheckinDate, checkinsReady, checkinsError } = useWalk();
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);

  if (!info) {
    return (
      <SafeAreaView style={styles.page}>
        <BackLink label="Check in" onPress={() => navigation.goBack()} style={styles.content} />
      </SafeAreaView>
    );
  }
  const blocked = !sent && checkinsReady ? checkinBlockReason(type) : null;
  const canSend = checkinsReady && !blocked && validReference(reference);

  async function send() {
    setError('');
    try {
      const checkin = await submitCheckin(type, reference);
      setSent(checkin);
    } catch (err) {
      setError(err.message);
      return false;
    }
    return true;
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <BackLink label="Check in" onPress={() => navigation.goBack()} />
          <Text accessibilityRole="header" style={styles.title}>
            {info.label}
          </Text>
          <Text style={styles.points}>
            +{info.points} pts · {info.limit}
          </Text>

          {sent ? (
            <View style={[styles.card, styles.center]} accessibilityLiveRegion="polite">
              <View style={styles.doneIcon}>
                <Ionicons name="checkmark" size={30} color={COLORS.successText} />
              </View>
              <Text style={styles.doneTitle}>Sent for review</Text>
              <Text style={styles.fieldLabel}>CHECK-IN CODE</Text>
              <View style={styles.codeBox}>
                <Text style={styles.code} selectable>
                  {sent.code}
                </Text>
              </View>
              <Text style={styles.doneText}>
                Your {type === 'vet_check' ? 'vet' : 'council'} reference: {sent.reference}
              </Text>
              <Text style={styles.doneText}>
                We'll check it with your {type === 'vet_check' ? 'vet' : 'council'} and add +{info.points} pts once it's
                approved. You can follow it in History under Check-ins.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation.goBack()}
                style={({ pressed }) => [styles.doneButton, pressed && styles.pressed]}
              >
                <Text style={styles.doneButtonText}>Done</Text>
              </Pressable>
            </View>
          ) : blocked ? (
            <View style={styles.card}>
              <View style={styles.blockedRow}>
                <Ionicons name="time-outline" size={22} color={COLORS.secondary} />
                <Text style={styles.blockedText}>{blocked}</Text>
              </View>
              {nextCheckinDate(type) ? (
                <Text style={styles.nextText}>{nextCheckinLabel(nextCheckinDate(type))}</Text>
              ) : null}
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>{info.referenceLabel}</Text>
              <TextInput
                accessibilityLabel={info.referenceLabel.toLowerCase()}
                value={reference}
                onChangeText={(text) => {
                  setReference(text.replace(/[^A-Za-z0-9 /-]/g, '').slice(0, 40));
                  setError('');
                }}
                onBlur={() => setReference((value) => normalizeReference(value))}
                placeholder={info.placeholder}
                placeholderTextColor={COLORS.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                style={styles.input}
              />
              <Text style={styles.hint}>{info.hint}</Text>

              <View style={styles.steps}>
                {[
                  'Enter the reference number and swipe to send it.',
                  `Our team checks it with your ${type === 'vet_check' ? 'vet' : 'council'}, usually within a few days.`,
                  `Once approved, +${info.points} pts are added to your balance automatically.`,
                ].map((step, index) => (
                  <View key={step} style={styles.step}>
                    <Text style={styles.stepNumber}>{index + 1}</Text>
                    <Text style={styles.stepText}>{step}</Text>
                  </View>
                ))}
              </View>

              {error ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
              ) : null}
              <SwipeToConfirm
                key={canSend ? 'ready' : 'waiting'}
                onComplete={send}
                disabled={!canSend}
                label="Swipe to send"
                busyLabel="Sending…"
                accessibilityLabel={`Swipe to send ${info.label.toLowerCase()} reference`}
                disabledAccessibilityLabel="Enter a reference number first"
                accessibilityHint="Swipe the circle to the right to send it for review"
              />
              {!canSend && checkinsReady ? (
                <Text style={styles.swipeHint}>Enter a reference number (at least 3 characters) to send.</Text>
              ) : null}
              {!checkinsReady ? (
                <Text style={styles.swipeHint}>
                  {checkinsError
                    ? "Couldn't load your check-ins. Check your connection and try again."
                    : 'Loading your check-ins…'}
                </Text>
              ) : null}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.ink },
  points: { color: COLORS.primary, fontSize: 16, fontWeight: '800', marginTop: 4, marginBottom: 16 },
  card: { backgroundColor: COLORS.card, borderRadius: 22, padding: 18 },
  center: { alignItems: 'center' },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.parchment,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.track,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
    letterSpacing: 0.5,
  },
  hint: { color: COLORS.muted, fontSize: 13, lineHeight: 18, marginTop: 8 },
  steps: { marginTop: 16, gap: 10 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primarySoft,
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 22,
    overflow: 'hidden',
  },
  stepText: { flex: 1, color: COLORS.ink, fontSize: 14, lineHeight: 20 },
  error: { color: COLORS.primary, fontSize: 13, fontWeight: '700', marginTop: 14 },
  swipeHint: { color: COLORS.muted, fontSize: 12, textAlign: 'center', marginTop: 8 },
  blockedRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  blockedText: { flex: 1, color: COLORS.ink, fontSize: 15, lineHeight: 21 },
  nextText: { color: COLORS.secondary, fontSize: 14, fontWeight: '800', marginTop: 10, marginLeft: 32 },
  doneIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: { color: COLORS.ink, fontSize: 20, fontWeight: '800', marginTop: 10, marginBottom: 12 },
  codeBox: {
    backgroundColor: COLORS.parchment,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 4,
  },
  code: { color: COLORS.ink, fontSize: 20, fontWeight: '800', letterSpacing: 1.5 },
  doneText: { color: COLORS.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 6 },
  doneButton: {
    marginTop: 18,
    minHeight: 50,
    alignSelf: 'stretch',
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneButtonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.8 },
});
