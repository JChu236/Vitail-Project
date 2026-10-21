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
import { pickSquarePhoto } from '../services/photoPicker';
import { useAuth } from '../context/AuthContext';
import { useDogProfile } from '../context/DogProfileContext';
import BreedPicker from '../components/BreedPicker';
import BirthdayField from '../components/BirthdayField';
import { DEFAULT_AVATAR_BG, DefaultAvatarIcon } from '../components/DogAvatarButton';
import { Ionicons } from '@expo/vector-icons';
import { resolveBreedTraits } from '../services/walkGoal';
import { ageInMonths, birthdayError, formatDogAge } from '../services/dogAge';
import { fromIsoDate, toIsoDate } from '../services/historyCalendar';
import { MAX_DOG_NAME, nameFontSize } from '../services/names';
import { COLORS } from '../theme/colors';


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

// --- Screen ---

export default function DogProfileScreen({ navigation }) {
  const { user } = useAuth();
  const { dog, saveDog, photoUri, setPhotoUri, loading: loadingProfile } = useDogProfile();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(dog);
  const [saving, setSaving] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [birthdayProblem, setBirthdayProblem] = useState('');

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
    // The birthday is edited as DD/MM/YYYY; the age is always worked out from it.
    setDraft({ ...dog, birthday: fromIsoDate(dog.birthday) });
    setBirthdayProblem('');
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  async function saveEditing() {
    const birthday = toIsoDate(draft.birthday);
    const problem = birthdayError(birthday);
    if (problem) {
      setBirthdayProblem(problem);
      return;
    }
    const next = {
      ...draft,
      birthday,
      ageMonths: ageInMonths(birthday),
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
    const uri = await pickSquarePhoto('set a picture for your dog');
    if (uri) setPhotoUri(uri);
  }

  function removePhoto() {
    setPhotoUri(null);
  }

  if (loadingProfile) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerFill]} edges={['top', 'left', 'right']}>
        <ActivityIndicator size="large" color={COLORS.primary} />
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
                <DefaultAvatarIcon size={76} />
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={20} color={COLORS.white} />
            </View>
          </Pressable>

          <Text style={[styles.name, { fontSize: nameFontSize(dog.name, 26, 16, 17) }]}>{dog.name}</Text>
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
                <Ionicons name="pencil" size={15} color={COLORS.primary} />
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
                  maxLength={MAX_DOG_NAME}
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
              <Field label="Birthday">
                <BirthdayField
                  value={draft.birthday}
                  onChange={(v) => { setDraft((d) => ({ ...d, birthday: v })); setBirthdayProblem(''); }}
                  inputStyle={styles.input}
                  error={!!birthdayProblem}
                />
                {birthdayProblem ? <Text style={styles.errorText}>{birthdayProblem}</Text> : null}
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
              <Row label="Birthday" value={dog.birthday ? fromIsoDate(dog.birthday) : 'Not set'} />
              <Row label="Age" value={formatDogAge(dog.ageMonths)} />
              <Row label="Weight" value={`${dog.weightKg} kg`} last />
            </View>
          )}
        </View>

        {/* Calculated card -------------------------------------------------- */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Calculated</Text>
            <View style={styles.lockPill}>
              <Ionicons name="lock-closed" size={12} color={COLORS.muted} />
              <Text style={styles.lockPillText}>Auto</Text>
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
  if (label === 'High') return COLORS.success;
  if (label === 'Moderate') return COLORS.secondary;
  return COLORS.copper;
}
function energyBadgeStyle(label) {
  if (label === 'High') return { backgroundColor: '#E6EBCB' };
  if (label === 'Moderate') return { backgroundColor: COLORS.secondarySoft };
  return { backgroundColor: '#F7E4DE' };
}
function energyBadgeTextStyle(label) {
  if (label === 'High') return { color: '#617005' };
  if (label === 'Moderate') return { color: COLORS.secondary };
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
  photoPlaceholder: { backgroundColor: DEFAULT_AVATAR_BG, alignItems: 'center', justifyContent: 'center' },
  cameraBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    borderWidth: 3,
    borderColor: COLORS.parchment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  breed: { color: COLORS.primary, fontSize: 16, fontWeight: '700', marginTop: 2 },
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

  editPill: { backgroundColor: COLORS.primarySoft, borderRadius: 16, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: COLORS.copper, fontSize: 12, fontWeight: '700' },
  editActions: { flexDirection: 'row', gap: 8 },
  ghostBtn: { borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: '#EFE9DF' },
  ghostBtnText: { color: COLORS.muted, fontSize: 13, fontWeight: '800' },
  primaryBtn: { borderRadius: 16, paddingHorizontal: 15, paddingVertical: 7, backgroundColor: COLORS.primary, minWidth: 56, alignItems: 'center' },
  primaryBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  lockPill: { backgroundColor: '#EFE9DF', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 5 },
  lockPillText: { color: COLORS.muted, fontSize: 12, fontWeight: '800' },
  pressed: { opacity: 0.75 },

  rows: {},
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#EDE7DD' },
  rowLabel: { color: COLORS.muted, fontSize: 14 },
  rowValue: { color: COLORS.ink, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12 },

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
