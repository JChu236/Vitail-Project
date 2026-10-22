import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useDogProfile } from '../context/DogProfileContext';
import { useAuth } from '../context/AuthContext';
import BreedPicker from '../components/BreedPicker';
import DailyGoalSlider from '../components/DailyGoalSlider';
import BirthdayField from '../components/BirthdayField';
import { DEFAULT_AVATAR_BG, DefaultAvatarIcon } from '../components/DogAvatarButton';
import { suggestWalkGoal, suggestWalkGoalRange } from '../services/walkGoal';
import { ageInMonths, birthdayError } from '../services/dogAge';
import { formatMicrochip, normalizeMicrochip, validMicrochip } from '../services/microchip';
import { toIsoDate } from '../services/historyCalendar';
import { MAX_DOG_NAME } from '../services/names';
import { COLORS } from '../theme/colors';


const EMPTY_FORM = {
  name: '',
  breedId: null,
  breedName: '',
  customBreedName: '',
  isBrachycephalic: false,
  birthday: '', // DD/MM/YYYY as typed
  weightKg: '',
  microchip: '', // optional, 15 digits
  exerciseLevel: 'moderate',
};

// Letters, spaces, apostrophes and hyphens only — no digits or other symbols.
function sanitizeAlpha(text) {
  return text.replace(/[^a-zA-Z\s'-]/g, '');
}
// Digits with at most one decimal point.
function sanitizeDecimal(text) {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
}

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = true;
  if (!form.breedId) errors.breedId = true;
  const birthdayProblem = birthdayError(toIsoDate(form.birthday));
  if (birthdayProblem) errors.birthday = birthdayProblem;
  const weight = Number(form.weightKg);
  if (!form.weightKg || !Number.isFinite(weight) || weight <= 0) errors.weightKg = true;
  if (form.microchip && !validMicrochip(form.microchip)) errors.microchip = 'A microchip ID is 15 digits.';
  return errors;
}

// Shown once, right after sign-up, in place of the tab navigator — no way to
// skip it (no back button, no tab bar) until a complete profile is saved.
// Two internal steps: dog details, then a suggested daily-goal slider.
export default function DogSetupScreen() {
  const { photoUri, setPhotoUri, saveDog, submitMicrochip } = useDogProfile();
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [goalSuggestion, setGoalSuggestion] = useState(null);
  const [goalRange, setGoalRange] = useState(null);
  const [goalKm, setGoalKm] = useState(null);

  function setField(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: false }));
  }

  async function changePhoto() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission needed', 'Allow photo access to set a picture for your dog.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled) return;
      setPhotoUri(result.assets[0].uri);
    } catch (err) {
      Alert.alert('Could not open photos', 'Something went wrong picking an image.');
    }
  }

  function removePhoto() {
    setPhotoUri(null);
  }

  function goToGoalStep() {
    const nextErrors = validate(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      // A typed-but-wrong birthday gets its own message; otherwise something is blank.
      const required = ['name', 'breedId', 'birthday', 'weightKg'].some((key) => nextErrors[key]);
      setFormError(form.birthday.trim() && nextErrors.birthday
        ? nextErrors.birthday
        : required ? 'Please fill out every field before continuing.' : nextErrors.microchip);
      return;
    }
    setFormError(null);
    const traits = {
      breedId: form.breedId,
      isBrachycephalic: form.breedId === 'other' ? form.isBrachycephalic : undefined,
      ageMonths: ageInMonths(toIsoDate(form.birthday)),
      weightKg: Number(form.weightKg),
      exerciseLevel: form.exerciseLevel,
    };
    const suggestion = suggestWalkGoal(traits);
    const range = suggestWalkGoalRange(traits);
    setGoalSuggestion(suggestion);
    setGoalRange(range);
    setGoalKm(suggestion.km);
    setStep(2);
  }

  function backToDetails() {
    setStep(1);
  }

  async function handleFinish() {
    setSaving(true);
    try {
      // Optional microchip: sent for confirmation first, so a problem (e.g. a number
      // already registered) can be fixed here before setup finishes.
      if (form.microchip) {
        try {
          await submitMicrochip(form.microchip);
        } catch (err) {
          setFormError(`${err.message} You can also leave it blank and add it later in Dog Profile.`);
          return;
        }
      }
      // The goal goes first: saving the dog marks setup complete, and the main
      // app (which reads this goal) opens as soon as that happens.
      await AsyncStorage.setItem(`vitail:dailyGoalKm:v1:${user.uid}`, String(goalKm));
      await saveDog(
        {
          name: form.name.trim(),
          breedId: form.breedId,
          breedName: form.breedName,
          customBreedName: form.breedId === 'other' ? form.customBreedName.trim() : '',
          isBrachycephalic: form.breedId === 'other' ? !!form.isBrachycephalic : null,
          birthday: toIsoDate(form.birthday),
          ageMonths: ageInMonths(toIsoDate(form.birthday)),
          weightKg: Number(form.weightKg),
          exerciseLevel: form.exerciseLevel,
        },
        { dogProfileComplete: true },
      );
      // No manual navigation: AuthContext's live profile listener sees
      // dogProfileComplete flip to true and App.js's Gate swaps to the main app.
    } catch (err) {
      setFormError("Could not save your dog's profile. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  const breedFieldLabel =
    form.breedId === 'other' ? (form.customBreedName || 'Other / not listed') : (form.breedName || 'Select a breed');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {step === 1 ? (
            <>
              <View style={styles.header}>
                <Pressable
                  style={styles.photoWrap}
                  onPress={changePhoto}
                  accessibilityRole="button"
                  accessibilityLabel="Add a dog photo"
                >
                  {photoUri ? (
                    <Image source={{ uri: photoUri }} style={styles.photo} />
                  ) : (
                    <View style={[styles.photo, styles.photoPlaceholder]}>
                      <DefaultAvatarIcon size={54} />
                    </View>
                  )}
                  <View style={styles.cameraBadge}>
                    <Text style={styles.cameraGlyph}>＋</Text>
                  </View>
                </Pressable>
                <Text style={styles.photoHint}>Add a photo (optional)</Text>
                {photoUri ? (
                  <Pressable onPress={removePhoto} accessibilityRole="button" accessibilityLabel="Remove dog photo">
                    <Text style={styles.removePhotoText}>Remove photo</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.eyebrow}>ONE LAST STEP</Text>
                <Text style={styles.title}>Tell us about your dog</Text>
                <Text style={styles.subtitle}>
                  We use these details to personalize goals and rewards. You can update them anytime later.
                </Text>
              </View>

              <View style={styles.card}>
                {formError ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorBannerText}>{formError}</Text>
                  </View>
                ) : null}

                <Field label="Name" error={errors.name}>
                  <TextInput
                    style={[styles.input, errors.name && styles.inputError]}
                    value={form.name}
                    onChangeText={(v) => setField('name', sanitizeAlpha(v))}
                    placeholder="Dog's name"
                  maxLength={MAX_DOG_NAME}
                    placeholderTextColor={COLORS.muted}
                    autoCapitalize="words"
                  />
                </Field>

                <Field label="Breed" error={errors.breedId}>
                  <Pressable
                    style={[styles.input, errors.breedId && styles.inputError]}
                    onPress={() => setPickerVisible(true)}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: form.breedId ? COLORS.ink : COLORS.muted, fontSize: 15 }}>
                      {breedFieldLabel}
                    </Text>
                  </Pressable>
                </Field>

                <Field label="Birthday" error={errors.birthday}>
                  <BirthdayField
                    value={form.birthday}
                    onChange={(v) => setField('birthday', v)}
                    inputStyle={styles.input}
                    error={!!errors.birthday}
                  />
                </Field>

                <Field label="Weight (kg)" error={errors.weightKg}>
                  <TextInput
                    style={[styles.input, errors.weightKg && styles.inputError]}
                    value={form.weightKg}
                    onChangeText={(v) => setField('weightKg', sanitizeDecimal(v))}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 18.5"
                    placeholderTextColor={COLORS.muted}
                  />
                </Field>

                <Field label="Microchip ID (optional)" error={errors.microchip}>
                  <TextInput
                    style={[styles.input, errors.microchip && styles.inputError]}
                    value={formatMicrochip(form.microchip)}
                    onChangeText={(v) => setField('microchip', normalizeMicrochip(v))}
                    keyboardType="number-pad"
                    placeholder="15 digits, e.g. 985 141 000 123 456"
                    placeholderTextColor={COLORS.muted}
                    accessibilityLabel="Microchip ID, optional"
                  />
                  <Text style={styles.fieldHint}>
                    Needed to claim rewards. It's on your dog's registration papers or from your vet. You can add it later in Dog Profile.
                  </Text>
                </Field>

                <Pressable
                  style={({ pressed }) => [styles.submitButton, pressed && styles.submitButtonPressed]}
                  onPress={goToGoalStep}
                  accessibilityRole="button"
                >
                  <Text style={styles.submitButtonText}>Continue</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <View style={styles.header}>
                <Text style={styles.eyebrow}>LAST STEP</Text>
                <Text style={styles.title}>Here's a suggested daily goal</Text>
                <Text style={styles.subtitle}>
                  Based on your dog's breed, age and weight. {goalSuggestion?.isUpperLimit
                    ? 'This is a daily maximum — walk up to this much.'
                    : 'Aim for about this much each day.'} You can adjust it with the slider below.
                </Text>
              </View>

              <View style={styles.card}>
                {formError ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorBannerText}>{formError}</Text>
                  </View>
                ) : null}

                {goalRange && goalSuggestion ? (
                  <DailyGoalSlider
                    minKm={goalRange.min}
                    maxKm={goalRange.max}
                    suggestedKm={goalSuggestion.km}
                    valueKm={goalKm}
                    onChange={setGoalKm}
                    step={0.125}
                  />
                ) : null}

                {goalSuggestion?.notes?.length ? (
                  <View style={styles.notesBlock}>
                    {goalSuggestion.notes.map((note) => (
                      <Text key={note} style={styles.noteText}>• {note}</Text>
                    ))}
                  </View>
                ) : null}

                <Text style={styles.helperText}>
                  This is a guideline, not veterinary advice. Check with a vet for puppies, seniors, or dogs
                  with health conditions.
                </Text>

                <View style={styles.editActions}>
                  <Pressable
                    onPress={backToDetails}
                    style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.ghostBtnText}>Back</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.submitButton,
                      styles.submitButtonFlex,
                      pressed && styles.submitButtonPressed,
                      saving && styles.submitButtonDisabled,
                    ]}
                    onPress={handleFinish}
                    disabled={saving}
                    accessibilityRole="button"
                  >
                    {saving ? (
                      <ActivityIndicator color={COLORS.white} />
                    ) : (
                      <Text style={styles.submitButtonText}>Save &amp; Continue</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <BreedPicker
        visible={pickerVisible}
        initialValue={form}
        onClose={() => setPickerVisible(false)}
        onSelect={(result) => {
          setForm((f) => ({ ...f, ...result }));
          setErrors((e) => ({ ...e, breedId: false }));
          setPickerVisible(false);
        }}
      />
    </SafeAreaView>
  );
}

function Field({ label, error, children }) {
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, error && styles.fieldLabelError]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },

  header: { marginBottom: 20 },
  photoWrap: { width: 100, height: 100, alignSelf: 'center', marginBottom: 8 },
  photo: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: COLORS.card },
  photoPlaceholder: { backgroundColor: DEFAULT_AVATAR_BG, alignItems: 'center', justifyContent: 'center' },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.parchment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraGlyph: { color: COLORS.white, fontSize: 16, fontWeight: '800', lineHeight: 18 },
  photoHint: { color: COLORS.muted, fontSize: 12, alignSelf: 'center', marginBottom: 14 },
  removePhotoText: { color: COLORS.copper, fontSize: 12, fontWeight: '700', alignSelf: 'center', marginTop: -8, marginBottom: 14 },
  eyebrow: { color: COLORS.copper, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: COLORS.ink, fontSize: 26, fontWeight: '800', marginTop: 6 },
  subtitle: { color: COLORS.muted, fontSize: 14, marginTop: 6, lineHeight: 20 },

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

  errorBanner: {
    backgroundColor: COLORS.errorSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.copper,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  errorBannerText: { color: COLORS.copper, fontSize: 13, fontWeight: '700' },

  field: { gap: 6 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  fieldLabelError: { color: COLORS.copper },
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
  inputError: { borderColor: COLORS.copper },
  fieldHint: { color: COLORS.muted, fontSize: 12, lineHeight: 17 },

  notesBlock: { gap: 4 },
  noteText: { color: COLORS.muted, fontSize: 12, lineHeight: 17 },
  helperText: { color: COLORS.muted, fontSize: 11, lineHeight: 16 },

  editActions: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  ghostBtn: { borderRadius: 16, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.sand },
  ghostBtnText: { color: COLORS.muted, fontWeight: '800' },
  pressed: { opacity: 0.75 },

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
  submitButtonFlex: { flex: 1, marginTop: 0 },
  submitButtonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  submitButtonDisabled: { opacity: 0.7 },
  submitButtonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
});
