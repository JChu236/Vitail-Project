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
import { useUserProfile, MAX_NAME_LENGTH } from '../context/UserProfileContext';
import { pickSquarePhoto } from '../services/photoPicker';

const COLORS = {
  parchment: '#F0EEE9',
  blue: '#0F4C81',
  copper: '#CD533B',
  ink: '#263238',
  muted: '#687078',
  card: '#FFFCF7',
  track: '#DDD9D0',
  white: '#FFFFFF',
};

export default function EditProfileScreen({ navigation }) {
  const { name, saveName, photoUri, setPhotoUri, email } = useUserProfile();
  const [draftName, setDraftName] = useState(name);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const trimmed = draftName.trim();
  const changed = trimmed !== name;
  const initial = (trimmed || name || 'G').charAt(0).toUpperCase();

  async function changePhoto() {
    const uri = await pickSquarePhoto('set your profile picture');
    if (uri) setPhotoUri(uri);
  }

  async function save() {
    if (!trimmed) {
      setFormError('Please enter your name.');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await saveName(trimmed);
      navigation.goBack();
    } catch (err) {
      Alert.alert('Could not save', 'Your name was not saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.closeRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close edit profile"
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <View style={styles.header}>
            <Pressable
              style={styles.photoWrap}
              onPress={changePhoto}
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
            >
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.photo} />
              ) : (
                <View style={[styles.photo, styles.photoPlaceholder]}>
                  <Text style={styles.photoInitial}>{initial}</Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <Text style={styles.cameraGlyph}>＋</Text>
              </View>
            </Pressable>
            <Text style={styles.title}>Edit Profile</Text>
            <Text style={styles.photoHint}>Tap the photo to change it (stays on this device)</Text>
            {photoUri ? (
              <Pressable onPress={() => setPhotoUri(null)} accessibilityRole="button" accessibilityLabel="Remove profile photo">
                <Text style={styles.removePhotoText}>Remove photo</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.card}>
            {formError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{formError}</Text>
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>NAME</Text>
              <TextInput
                style={styles.input}
                value={draftName}
                onChangeText={setDraftName}
                placeholder="Your name"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="words"
                maxLength={MAX_NAME_LENGTH}
                returnKeyType="done"
                onSubmitEditing={save}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>EMAIL</Text>
              <View style={[styles.input, styles.inputReadOnly]}>
                <Text style={styles.readOnlyText}>{email || 'Not signed in'}</Text>
              </View>
              <Text style={styles.helperText}>
                {email
                  ? 'Your sign-in email can’t be changed here yet.'
                  : 'You’re using Vitail as a guest — your name and photo are saved on this device only.'}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.pressed,
                (saving || !changed) && styles.saveButtonDisabled,
              ]}
              onPress={save}
              disabled={saving || !changed}
              accessibilityRole="button"
            >
              {saving ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.saveButtonText}>Save</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { paddingHorizontal: 20, paddingTop: 32, paddingBottom: 32, gap: 16 },

  closeRow: { alignItems: 'flex-end', marginTop: -16 },
  closeBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.card,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  closeBtnText: { color: COLORS.muted, fontSize: 16, fontWeight: '800' },

  header: { alignItems: 'center', marginBottom: 2 },
  photoWrap: { width: 140, height: 140, marginBottom: 12 },
  photo: { width: 140, height: 140, borderRadius: 70, borderWidth: 4, borderColor: COLORS.card },
  photoPlaceholder: { backgroundColor: COLORS.blue, alignItems: 'center', justifyContent: 'center' },
  photoInitial: { color: COLORS.white, fontSize: 56, fontWeight: '800' },
  cameraBadge: {
    position: 'absolute', right: 2, bottom: 2, width: 40, height: 40, borderRadius: 20,
    backgroundColor: COLORS.blue, borderWidth: 3, borderColor: COLORS.parchment,
    alignItems: 'center', justifyContent: 'center',
  },
  cameraGlyph: { color: COLORS.white, fontSize: 22, fontWeight: '800', lineHeight: 24 },
  title: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  photoHint: { color: COLORS.muted, fontSize: 12, marginTop: 6, textAlign: 'center', paddingHorizontal: 24 },
  removePhotoText: { color: COLORS.copper, fontSize: 12, fontWeight: '700', marginTop: 4 },

  card: {
    backgroundColor: COLORS.card, borderRadius: 22, padding: 19, gap: 14,
    shadowColor: '#51483C', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2,
  },
  errorBanner: {
    backgroundColor: '#FBE7E2', borderRadius: 14, borderWidth: 1, borderColor: COLORS.copper,
    paddingHorizontal: 14, paddingVertical: 11,
  },
  errorBannerText: { color: COLORS.copper, fontSize: 13, fontWeight: '700' },

  field: { gap: 6 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  input: {
    backgroundColor: COLORS.parchment, borderRadius: 14, borderWidth: 1, borderColor: COLORS.track,
    paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: COLORS.ink,
  },
  inputReadOnly: { backgroundColor: '#EBE8E1' },
  readOnlyText: { color: COLORS.muted, fontSize: 15 },
  helperText: { color: COLORS.muted, fontSize: 12 },

  saveButton: {
    minHeight: 54, borderRadius: 18, backgroundColor: COLORS.blue,
    alignItems: 'center', justifyContent: 'center', marginTop: 4,
  },
  saveButtonDisabled: { opacity: 0.5 },
  saveButtonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.75 },
});
