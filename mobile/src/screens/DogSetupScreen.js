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
import { useDogProfile } from '../context/DogProfileContext';

const COLORS = {
  parchment: '#F0EEE9',
  blue: '#0F4C81',
  copper: '#CD533B',
  moss: '#8EA604',
  ink: '#263238',
  muted: '#687078',
  card: '#FFFCF7',
  track: '#DDD9D0',
  white: '#FFFFFF',
};

const SIZE_OPTIONS = ['Small', 'Medium', 'Large'];

const EMPTY_FORM = { name: '', breed: '', ageYears: '', weightKg: '', size: null };

// Letters, spaces, apostrophes and hyphens only — no digits or other symbols.
function sanitizeAlpha(text) {
  return text.replace(/[^a-zA-Z\s'-]/g, '');
}
// Whole numbers only.
function sanitizeInteger(text) {
  return text.replace(/[^0-9]/g, '');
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
  if (!form.breed.trim()) errors.breed = true;
  const age = Number(form.ageYears);
  if (!form.ageYears || !Number.isInteger(age) || age <= 0) errors.ageYears = true;
  const weight = Number(form.weightKg);
  if (!form.weightKg || !Number.isFinite(weight) || weight <= 0) errors.weightKg = true;
  if (!form.size) errors.size = true;
  return errors;
}

// Shown once, right after sign-up, in place of the tab navigator — no way to
// skip it (no back button, no tab bar) until a complete profile is saved.
export default function DogSetupScreen() {
  const { photoUri, setPhotoUri, saveDog } = useDogProfile();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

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

  async function handleSubmit() {
    const nextErrors = validate(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError('Please fill out every field before continuing.');
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await saveDog(
        {
          name: form.name.trim(),
          breed: form.breed.trim(),
          ageYears: Number(form.ageYears),
          weightKg: Number(form.weightKg),
          size: form.size,
        },
        { dogProfileComplete: true },
      );
      // No manual navigation: AuthContext's live profile listener sees
      // dogProfileComplete flip to true and App.js's Gate swaps to the main app.
    } catch (err) {
      setFormError('Could not save your dog’s profile. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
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
                  <Text style={styles.photoFace}>🐶</Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <Text style={styles.cameraGlyph}>＋</Text>
              </View>
            </Pressable>
            <Text style={styles.photoHint}>Add a photo (optional)</Text>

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
                placeholderTextColor={COLORS.muted}
                autoCapitalize="words"
              />
            </Field>

            <Field label="Breed" error={errors.breed}>
              <TextInput
                style={[styles.input, errors.breed && styles.inputError]}
                value={form.breed}
                onChangeText={(v) => setField('breed', sanitizeAlpha(v))}
                placeholder="e.g. Border Collie"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="words"
              />
            </Field>

            <Field label="Age (years)" error={errors.ageYears}>
              <TextInput
                style={[styles.input, errors.ageYears && styles.inputError]}
                value={form.ageYears}
                onChangeText={(v) => setField('ageYears', sanitizeInteger(v))}
                keyboardType="number-pad"
                placeholder="e.g. 3"
                placeholderTextColor={COLORS.muted}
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

            <Field label="Size" error={errors.size}>
              <View style={styles.chipRow}>
                {SIZE_OPTIONS.map((option) => {
                  const active = form.size === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => setField('size', option)}
                      style={[styles.chip, active && styles.chipActive, errors.size && !active && styles.chipError]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{option}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Field>

            <Pressable
              style={({ pressed }) => [
                styles.submitButton,
                pressed && styles.submitButtonPressed,
                saving && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmit}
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
        </ScrollView>
      </KeyboardAvoidingView>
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
  photoPlaceholder: { backgroundColor: '#E6D6BE', alignItems: 'center', justifyContent: 'center' },
  photoFace: { fontSize: 44 },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.blue,
    borderWidth: 2,
    borderColor: COLORS.parchment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraGlyph: { color: COLORS.white, fontSize: 16, fontWeight: '800', lineHeight: 18 },
  photoHint: { color: COLORS.muted, fontSize: 12, alignSelf: 'center', marginBottom: 14 },
  eyebrow: { color: COLORS.copper, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: COLORS.ink, fontSize: 26, fontWeight: '800', marginTop: 6 },
  subtitle: { color: COLORS.muted, fontSize: 14, marginTop: 6, lineHeight: 20 },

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

  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.track,
    backgroundColor: COLORS.parchment,
  },
  chipActive: { backgroundColor: COLORS.blue, borderColor: COLORS.blue },
  chipError: { borderColor: COLORS.copper },
  chipText: { color: COLORS.muted, fontSize: 14, fontWeight: '700' },
  chipTextActive: { color: COLORS.white },

  submitButton: {
    minHeight: 58,
    borderRadius: 20,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: COLORS.blue,
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  submitButtonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  submitButtonDisabled: { opacity: 0.7 },
  submitButtonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
});
