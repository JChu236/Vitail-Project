import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { COLORS } from '../theme/colors';
import { formStyles, FormError } from '../components/FormField';
import CloseButton from '../components/CloseButton';
import PhotoButton from '../components/PhotoButton';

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
          <CloseButton onPress={() => navigation.goBack()} accessibilityLabel="Close edit profile" />

          <View style={styles.header}>
            <PhotoButton
              uri={photoUri}
              placeholder={<Text style={styles.photoInitial}>{initial}</Text>}
              placeholderColor={COLORS.primary}
              badge="add"
              onPress={changePhoto}
              accessibilityLabel="Change profile photo"
            />
            <Text style={styles.title}>Edit Profile</Text>
            <Text style={styles.photoHint}>Tap the photo to change it (stays on this device)</Text>
            {photoUri ? (
              <Pressable
                onPress={() => setPhotoUri(null)}
                accessibilityRole="button"
                accessibilityLabel="Remove profile photo"
              >
                <Text style={styles.removePhotoText}>Remove photo</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.card}>
            {formError ? <FormError message={formError} /> : null}

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>NAME</Text>
              <TextInput
                style={formStyles.input}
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
              <View style={[formStyles.input, styles.inputReadOnly]}>
                <Text style={styles.readOnlyText}>{email}</Text>
              </View>
              <Text style={styles.helperText}>Your sign-in email can’t be changed here yet.</Text>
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
              {saving ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.saveButtonText}>Save</Text>}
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

  header: { alignItems: 'center', marginBottom: 2 },
  photoInitial: { color: COLORS.white, fontSize: 56, fontWeight: '800' },
  title: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  photoHint: { color: COLORS.muted, fontSize: 12, marginTop: 6, textAlign: 'center', paddingHorizontal: 24 },
  removePhotoText: { color: COLORS.copper, fontSize: 12, fontWeight: '700', marginTop: 4 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 19,
    gap: 14,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  field: { gap: 6 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  inputReadOnly: { backgroundColor: COLORS.divider },
  readOnlyText: { color: COLORS.muted, fontSize: 15 },
  helperText: { color: COLORS.muted, fontSize: 12 },

  saveButton: {
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveButtonDisabled: { opacity: 0.5 },
  saveButtonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.75 },
});
