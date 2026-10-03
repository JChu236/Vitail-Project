import { useEffect, useMemo, useState } from 'react';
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
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import { useDogPhoto } from '../context/DogPhotoContext';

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

const BRACHYCEPHALIC_BREEDS = [
  'french bulldog',
  'english bulldog',
  'bulldog',
  'pug',
  'boston terrier',
  'boxer',
  'shih tzu',
  'pekingese',
  'cavalier king charles spaniel',
  'lhasa apso',
  'chow chow',
  'dogue de bordeaux',
  'bullmastiff',
];

const BREED_ENERGY = {
  'border collie': 0.95,
  'australian shepherd': 0.9,
  'jack russell terrier': 0.9,
  'labrador retriever': 0.8,
  'golden retriever': 0.75,
  'poodle': 0.7,
  'beagle': 0.7,
  'german shepherd': 0.75,
  'french bulldog': 0.4,
  'pug': 0.35,
  'bulldog': 0.3,
  'basset hound': 0.3,
  'great dane': 0.45,
  'shih tzu': 0.4,
};

function isBrachycephalic(breed) {
  return BRACHYCEPHALIC_BREEDS.includes(breed.trim().toLowerCase());
}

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

function calculateEnergyLevel({ breed, ageYears, size }) {
  const base = BREED_ENERGY[breed.trim().toLowerCase()] ?? 0.55;

  // Puppies run hot, seniors wind down.
  let ageFactor = 0;
  if (ageYears <= 1) ageFactor = 0.15;
  else if (ageYears <= 3) ageFactor = 0.05;
  else if (ageYears >= 9) ageFactor = -0.2;
  else if (ageYears >= 7) ageFactor = -0.1;

  // Larger dogs tire a little sooner on sustained activity.
  const sizeFactor = size === 'Large' ? -0.05 : size === 'Small' ? 0.03 : 0;

  const score = Math.min(Math.max(base + ageFactor + sizeFactor, 0.05), 1);
  const label = score >= 0.75 ? 'High' : score >= 0.45 ? 'Moderate' : 'Low';
  return { score, label };
}

// --- Screen ---

const INITIAL_DOG = {
  name: 'Milo',
  breed: 'Border Collie',
  ageYears: 3,
  weightKg: 18.5,
  size: 'Medium',
};

export default function DogProfileScreen({ navigation }) {
  const { user } = useAuth();
  const [dog, setDog] = useState(INITIAL_DOG);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(INITIAL_DOG);
  const [loadingProfile, setLoadingProfile] = useState(!!user);
  const [saving, setSaving] = useState(false);
  // The photo stays on-device only for now (no Firebase Storage yet) — shared
  // with the Home screen avatar via DogPhotoContext, separate from `dog` (which
  // is the part that syncs to Firestore).
  const { photoUri, setPhotoUri } = useDogPhoto();

  // Load the saved profile for whoever is signed in; guests just see local defaults.
  useEffect(() => {
    if (!user) {
      setDog(INITIAL_DOG);
      setLoadingProfile(false);
      return;
    }
    let cancelled = false;
    setLoadingProfile(true);
    getDoc(doc(db, 'users', user.uid))
      .then((snap) => {
        if (cancelled) return;
        const saved = snap.exists() ? snap.data().dog : null;
        setDog(saved ? { ...INITIAL_DOG, ...saved } : INITIAL_DOG);
      })
      .catch(() => {
        if (!cancelled) {
          Alert.alert('Could not load profile', 'Showing defaults instead. Check your connection.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const energy = useMemo(
    () => calculateEnergyLevel({ breed: dog.breed, ageYears: dog.ageYears, size: dog.size }),
    [dog.breed, dog.ageYears, dog.size],
  );
  const brachycephalic = useMemo(() => isBrachycephalic(dog.breed), [dog.breed]);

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
      ageYears: Number(draft.ageYears) || 0,
      weightKg: Number(draft.weightKg) || 0,
    };
    setDog(next);
    setEditing(false);

    if (!user) return; // guest: local only, nothing to sync

    setSaving(true);
    try {
      await setDoc(doc(db, 'users', user.uid), { dog: next }, { merge: true });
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
          <Text style={styles.breed}>{dog.breed}</Text>
          <Text style={styles.photoHint}>Tap the photo to change it (stays on this device)</Text>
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
                <TextInput
                  style={styles.input}
                  value={draft.breed}
                  onChangeText={(v) => setDraft((d) => ({ ...d, breed: sanitizeAlpha(v) }))}
                  placeholder="e.g. Border Collie"
                  placeholderTextColor={COLORS.muted}
                  autoCapitalize="words"
                />
              </Field>
              <Field label="Age (years)">
                <TextInput
                  style={styles.input}
                  value={String(draft.ageYears)}
                  onChangeText={(v) => setDraft((d) => ({ ...d, ageYears: sanitizeInteger(v) }))}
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
              <Field label="Size">
                <View style={styles.chipRow}>
                  {SIZE_OPTIONS.map((option) => {
                    const active = draft.size === option;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => setDraft((d) => ({ ...d, size: option }))}
                        style={[styles.chip, active && styles.chipActive]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{option}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Field>
            </View>
          ) : (
            <View style={styles.rows}>
              <Row label="Name" value={dog.name} />
              <Row label="Breed" value={dog.breed} />
              <Row label="Age" value={`${dog.ageYears} ${dog.ageYears === 1 ? 'year' : 'years'}`} />
              <Row label="Weight" value={`${dog.weightKg} kg`} />
              <Row label="Size" value={dog.size} last />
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
            <Text style={styles.helperText}>Derived from breed, age, and size.</Text>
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
  chipText: { color: COLORS.muted, fontSize: 14, fontWeight: '700' },
  chipTextActive: { color: COLORS.white },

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
