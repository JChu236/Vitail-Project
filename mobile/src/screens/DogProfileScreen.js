import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { useDogProfile } from '../context/DogProfileContext';
import BreedPicker from '../components/BreedPicker';
import { resolveBreedTraits } from '../services/walkGoal';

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

// --- Screen ---

export default function DogProfileScreen({ navigation }) {
  const { user } = useAuth();
  const { dog, saveDog, photoUri, setPhotoUri, loading: loadingProfile } = useDogProfile();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(dog);
  const [saving, setSaving] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);

  const traits = useMemo(
    () => resolveBreedTraits({
      breedId: dog.breedId,
      weightKg: dog.weightKg,
      isBrachycephalic: dog.breedId === 'other' ? dog.isBrachycephalic : undefined,
    }),
    [dog.breedId, dog.weightKg, dog.isBrachycephalic],
  );
  const energy = useMemo(() => {
    // Linear map of breeds.json's 1-5 rating onto the existing 0-1 score
    // scale (1->0, 3->0.5, 5->1), keeping the current label thresholds intact.
    const score = Math.min(Math.max((traits.energy - 1) / 4, 0.05), 1);
    const label = score >= 0.75 ? 'High' : score >= 0.45 ? 'Moderate' : 'Low';
    return { score, label };
  }, [traits.energy]);
  const brachycephalic = traits.brachycephalic;
  const sizeClass = traits.sizeClass;

  function startEditing() {
    setDraft(dog);
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  async function saveEditing() {
    const next = {
      ...draft,
      ageMonths: Number(draft.ageMonths) || 0,
      weightKg: Number(draft.weightKg) || 0,
      customBreedName: draft.breedId === 'other' ? (draft.customBreedName || '').trim() : '',
      isBrachycephalic: draft.breedId === 'other' ? !!draft.isBrachycephalic : null,
    };
    setEditing(false);
    setSaving(true);
    try {
      await saveDog(next);
    } catch (err) {
      Alert.alert(
        'Could not save',
        'Your changes are shown here but were not saved to your account. Check your connection and try again.',
      );
    } finally {
      setSaving(false);
    }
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

  if (loadingProfile) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerFill]} edges={['top', 'left', 'right']}>
        <ActivityIndicator size="large" color={COLORS.blue} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {navigation?.canGoBack() ? (
          <View style={styles.closeRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close dog profile"
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Header ---------------------------------------------------------- */}
        <View style={styles.header}>
          <Pressable
            style={styles.photoWrap}
            onPress={changePhoto}
            accessibilityRole="button"
            accessibilityLabel="Change dog photo"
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

          <Text style={styles.name}>{dog.name}</Text>
          <Text style={styles.breed}>
            {dog.breedId === 'other' ? (dog.customBreedName || 'Other / not listed') : dog.breedName}
          </Text>
          <Text style={styles.photoHint}>Tap the photo to change it (stays on this device)</Text>
          {photoUri ? (
            <Pressable onPress={removePhoto} accessibilityRole="button" accessibilityLabel="Remove dog photo">
              <Text style={styles.removePhotoText}>Remove photo</Text>
            </Pressable>
          ) : null}
          {!user ? (
            <Text style={styles.photoHint}>Sign in to save these details to your account</Text>
          ) : null}
        </View>

        {/* Details card -------------------------------------------------- */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Details</Text>
            {editing ? (
              <View style={styles.editActions}>
                <Pressable
                  onPress={cancelEditing}
                  style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.ghostBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={saveEditing}
                  disabled={saving}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed, saving && styles.pressed]}
                  accessibilityRole="button"
                >
                  {saving ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Save</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={startEditing}
                style={({ pressed }) => [styles.editPill, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Edit details"
              >
                <Text style={styles.editPillText}>✎ Edit</Text>
              </Pressable>
            )}
          </View>

          {editing ? (
            <View style={styles.form}>
              <Field label="Name">
                <TextInput
                  style={styles.input}
                  value={draft.name}
                  onChangeText={(v) => setDraft((d) => ({ ...d, name: sanitizeAlpha(v) }))}
                  placeholder="Dog's name"
                  placeholderTextColor={COLORS.muted}
                  autoCapitalize="words"
                />
              </Field>
              <Field label="Breed">
                <Pressable style={styles.input} onPress={() => setPickerVisible(true)} accessibilityRole="button">
                  <Text style={{ color: draft.breedId ? COLORS.ink : COLORS.muted, fontSize: 15 }}>
                    {draft.breedId === 'other'
                      ? (draft.customBreedName || 'Other / not listed')
                      : (draft.breedName || 'Select a breed')}
                  </Text>
                </Pressable>
              </Field>
              <Field label="Age (months)">
                <TextInput
                  style={styles.input}
                  value={String(draft.ageMonths)}
                  onChangeText={(v) => setDraft((d) => ({ ...d, ageMonths: sanitizeInteger(v) }))}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={COLORS.muted}
                />
              </Field>
              <Field label="Weight (kg)">
                <TextInput
                  style={styles.input}
                  value={String(draft.weightKg)}
                  onChangeText={(v) => setDraft((d) => ({ ...d, weightKg: sanitizeDecimal(v) }))}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={COLORS.muted}
                />
              </Field>
              <BreedPicker
                visible={pickerVisible}
                initialValue={draft}
                onClose={() => setPickerVisible(false)}
                onSelect={(result) => {
                  setDraft((d) => ({ ...d, ...result }));
                  setPickerVisible(false);
                }}
              />
            </View>
          ) : (
            <View style={styles.rows}>
              <Row label="Name" value={dog.name} />
              <Row
                label="Breed"
                value={dog.breedId === 'other' ? (dog.customBreedName || 'Other / not listed') : dog.breedName}
              />
              <Row
                label="Age"
                value={
                  dog.ageMonths < 12
                    ? `${dog.ageMonths} ${dog.ageMonths === 1 ? 'month' : 'months'}`
                    : `${Math.floor(dog.ageMonths / 12)} ${Math.floor(dog.ageMonths / 12) === 1 ? 'year' : 'years'}`
                }
              />
              <Row label="Weight" value={`${dog.weightKg} kg`} last />
            </View>
          )}
        </View>

        {/* Calculated card -------------------------------------------------- */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Calculated</Text>
            <View style={styles.lockPill}>
              <Text style={styles.lockPillText}>🔒 Auto</Text>
            </View>
          </View>

          <View style={styles.energyBlock}>
            <View style={styles.energyTop}>
              <Text style={styles.energyLabel}>Energy level</Text>
              <View style={[styles.energyBadge, energyBadgeStyle(energy.label)]}>
                <Text style={[styles.energyBadgeText, energyBadgeTextStyle(energy.label)]}>
                  {energy.label}
                </Text>
              </View>
            </View>
            <View style={styles.energyTrack}>
              <View
                style={[
                  styles.energyFill,
                  { width: `${Math.round(energy.score * 100)}%`, backgroundColor: energyColor(energy.label) },
                ]}
              />
            </View>
            <Text style={styles.helperText}>Derived from breed.</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.flagRow}>
            <View style={styles.flagCopy}>
              <Text style={styles.flagTitle}>Brachycephalic breed</Text>
              <Text style={styles.helperText}>
                Flat-faced breeds that overheat faster and need gentler walks.
              </Text>
            </View>
            <View style={[styles.flagChip, brachycephalic ? styles.flagChipYes : styles.flagChipNo]}>
              <Text
                style={[
                  styles.flagChipText,
                  brachycephalic ? styles.flagChipTextYes : styles.flagChipTextNo,
                ]}
              >
                {brachycephalic ? 'Yes' : 'No'}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.flagRow}>
            <View style={styles.flagCopy}>
              <Text style={styles.flagTitle}>Size class</Text>
              <Text style={styles.helperText}>Derived from breed (or weight, for Other).</Text>
            </View>
            <View style={[styles.flagChip, styles.flagChipNo]}>
              <Text style={[styles.flagChipText, styles.flagChipTextNo]}>
                {sizeClass.charAt(0).toUpperCase() + sizeClass.slice(1)}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, children }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

function Row({ label, value, last }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function energyColor(label) {
  if (label === 'High') return COLORS.moss;
  if (label === 'Moderate') return COLORS.blue;
  return COLORS.copper;
}
function energyBadgeStyle(label) {
  if (label === 'High') return { backgroundColor: '#E6EBCB' };
  if (label === 'Moderate') return { backgroundColor: '#DDEAF3' };
  return { backgroundColor: '#F7E4DE' };
}
function energyBadgeTextStyle(label) {
  if (label === 'High') return { color: '#617005' };
  if (label === 'Moderate') return { color: COLORS.blue };
  return { color: COLORS.copper };
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  centerFill: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 32, paddingBottom: 32, gap: 16 },

  closeRow: { alignItems: 'flex-end', marginTop: -16 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#51483C',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  closeBtnText: { color: COLORS.muted, fontSize: 16, fontWeight: '800' },

  header: { alignItems: 'center', marginBottom: 2 },
  photoWrap: { width: 140, height: 140, marginBottom: 12 },
  photo: { width: 140, height: 140, borderRadius: 70, borderWidth: 4, borderColor: COLORS.card },
  photoPlaceholder: { backgroundColor: '#E6D6BE', alignItems: 'center', justifyContent: 'center' },
  photoFace: { fontSize: 64 },
  cameraBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.blue,
    borderWidth: 3,
    borderColor: COLORS.parchment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraGlyph: { color: COLORS.white, fontSize: 22, fontWeight: '800', lineHeight: 24 },
  name: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  breed: { color: COLORS.blue, fontSize: 16, fontWeight: '700', marginTop: 2 },
  photoHint: { color: COLORS.muted, fontSize: 12, marginTop: 6, textAlign: 'center', paddingHorizontal: 24 },
  removePhotoText: { color: COLORS.copper, fontSize: 12, fontWeight: '700', marginTop: 4 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 19,
    shadowColor: '#51483C',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  cardTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', flex: 1 },

  editPill: { backgroundColor: '#DDEAF3', borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7 },
  editPillText: { color: COLORS.blue, fontSize: 13, fontWeight: '800' },
  editActions: { flexDirection: 'row', gap: 8 },
  ghostBtn: { borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: '#EFE9DF' },
  ghostBtnText: { color: COLORS.muted, fontSize: 13, fontWeight: '800' },
  primaryBtn: { borderRadius: 16, paddingHorizontal: 15, paddingVertical: 7, backgroundColor: COLORS.blue, minWidth: 56, alignItems: 'center' },
  primaryBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  lockPill: { backgroundColor: '#EFE9DF', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  lockPillText: { color: COLORS.muted, fontSize: 12, fontWeight: '800' },
  pressed: { opacity: 0.75 },

  rows: {},
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#EDE7DD' },
  rowLabel: { color: COLORS.muted, fontSize: 14 },
  rowValue: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },

  form: { gap: 14 },
  field: { gap: 6 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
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

  energyBlock: { gap: 9 },
  energyTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  energyLabel: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  energyBadge: { borderRadius: 14, paddingHorizontal: 11, paddingVertical: 5 },
  energyBadgeText: { fontSize: 12, fontWeight: '800' },
  energyTrack: { height: 10, borderRadius: 10, backgroundColor: COLORS.track, overflow: 'hidden' },
  energyFill: { height: '100%', borderRadius: 10 },
  helperText: { color: COLORS.muted, fontSize: 12 },

  divider: { height: 1, backgroundColor: '#EDE7DD', marginVertical: 16 },

  flagRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flagCopy: { flex: 1, gap: 3 },
  flagTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  flagChip: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 7 },
  flagChipYes: { backgroundColor: '#F7E4DE' },
  flagChipNo: { backgroundColor: '#E6EBCB' },
  flagChipText: { fontSize: 13, fontWeight: '800' },
  flagChipTextYes: { color: COLORS.copper },
  flagChipTextNo: { color: '#617005' },
});
