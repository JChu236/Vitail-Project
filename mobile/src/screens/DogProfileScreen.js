import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { pickSquarePhoto } from '../services/photoPicker';
import { useDogProfile } from '../context/DogProfileContext';
import { DEFAULT_AVATAR_BG, DefaultAvatarIcon } from '../components/DogAvatarButton';
import { Ionicons } from '@expo/vector-icons';
import { ageInMonths, birthdayError } from '../services/dogAge';
import { fromIsoDate, toIsoDate } from '../services/historyCalendar';
import { formatMicrochip, normalizeMicrochip, validMicrochip } from '../services/microchip';
import { nameFontSize } from '../services/names';
import { COLORS } from '../theme/colors';
import CloseButton from '../components/CloseButton';
import PhotoButton from '../components/PhotoButton';
import ConfirmDialog from '../components/ConfirmDialog';
import DogDetailsForm from '../components/dog/DogDetailsForm';
import DogDetailsView from '../components/dog/DogDetailsView';
import DogCalculatedCard from '../components/dog/DogCalculatedCard';

// --- Screen ---

export default function DogProfileScreen({ navigation, route }) {
  const {
    dog,
    saveDog,
    photoUri,
    setPhotoUri,
    loading: loadingProfile,
    microchip,
    submitMicrochip,
    removeMicrochip,
  } = useDogProfile();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(dog);
  const [saving, setSaving] = useState(false);
  const [birthdayProblem, setBirthdayProblem] = useState('');
  const [chipProblem, setChipProblem] = useState('');
  const chipLocked = microchip.status === 'verified';
  // Replacing or removing a pending microchip ID asks first.
  const [chipConfirm, setChipConfirm] = useState(null);

  // Opened from the reward page to add the microchip: go straight to editing.
  useEffect(() => {
    if (!route?.params?.editMicrochip || loadingProfile) return;
    startEditing();
    navigation.setParams({ editMicrochip: undefined });
    // Only when the request arrives (or the profile finishes loading); startEditing is a new
    // function every render and would otherwise re-run this each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [route?.params?.editMicrochip, loadingProfile]);

  function startEditing() {
    // The birthday is edited as DD/MM/YYYY; the age is always worked out from it.
    setDraft({ ...dog, birthday: fromIsoDate(dog.birthday), microchip: microchip.number || '' });
    setBirthdayProblem('');
    setChipProblem('');
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  async function saveEditing(chipConfirmed = false) {
    const birthday = toIsoDate(draft.birthday);
    const problem = birthdayError(birthday);
    if (problem) {
      setBirthdayProblem(problem);
      return;
    }
    // Microchip: optional; a new or changed number is sent for confirmation (until
    // it's confirmed, after which it's locked).
    const chip = normalizeMicrochip(draft.microchip);
    if (chip && !validMicrochip(draft.microchip)) {
      setChipProblem('A microchip ID is 15 digits.');
      return;
    }
    const pendingChip = !!microchip.number && (microchip.status === 'pending' || microchip.status === 'rejected');
    const replacing = !chipLocked && chip && chip !== microchip.number;
    const removing = !chipLocked && !chip && !!microchip.number;
    if (pendingChip && (replacing || removing) && !chipConfirmed) {
      setChipConfirm(
        replacing ? { kind: 'replace', from: microchip.number, to: chip } : { kind: 'remove', from: microchip.number },
      );
      return;
    }
    if (replacing || removing) {
      setSaving(true);
      try {
        if (replacing) await submitMicrochip(chip);
        else await removeMicrochip();
      } catch (err) {
        setChipProblem(err.message);
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    const { microchip: _chip, ...details } = draft;
    const next = {
      ...details,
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
    } catch {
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
          <CloseButton onPress={() => navigation.goBack()} accessibilityLabel="Close dog profile" />
        ) : null}

        {/* Header ---------------------------------------------------------- */}
        <View style={styles.header}>
          <PhotoButton
            uri={photoUri}
            placeholder={<DefaultAvatarIcon size={76} />}
            placeholderColor={DEFAULT_AVATAR_BG}
            badge="camera"
            onPress={changePhoto}
            accessibilityLabel="Change dog photo"
          />

          <Text style={[styles.name, { fontSize: nameFontSize(dog.name, 26, 16, 17) }]}>{dog.name}</Text>
          <Text style={styles.breed}>
            {dog.breedId === 'other' ? dog.customBreedName || 'Other / not listed' : dog.breedName}
          </Text>
          <Text style={styles.photoHint}>Tap the photo to change it (stays on this device)</Text>
          {photoUri ? (
            <Pressable onPress={removePhoto} accessibilityRole="button" accessibilityLabel="Remove dog photo">
              <Text style={styles.removePhotoText}>Remove photo</Text>
            </Pressable>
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
                  onPress={() => saveEditing()}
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
            <DogDetailsForm
              draft={draft}
              onChange={setDraft}
              microchip={microchip}
              birthdayProblem={birthdayProblem}
              chipProblem={chipProblem}
              onClearProblems={() => {
                setBirthdayProblem('');
                setChipProblem('');
              }}
            />
          ) : (
            <DogDetailsView dog={dog} microchip={microchip} />
          )}
        </View>

        {/* Calculated card -------------------------------------------------- */}
        <DogCalculatedCard dog={dog} />
      </ScrollView>

      <ConfirmDialog
        visible={!!chipConfirm}
        title={chipConfirm?.kind === 'remove' ? 'Remove pending microchip ID?' : 'Replace pending microchip ID?'}
        body={
          chipConfirm?.kind === 'remove'
            ? `Your pending microchip ID ${formatMicrochip(chipConfirm?.from || '')} will be cancelled and removed. Rewards stay locked until a microchip ID is confirmed.`
            : `Your pending microchip ID ${formatMicrochip(chipConfirm?.from || '')} will be cancelled and replaced with ${formatMicrochip(chipConfirm?.to || '')}, which will be pending until it's confirmed.`
        }
        cancelLabel="Keep current"
        confirmLabel={chipConfirm?.kind === 'remove' ? 'Remove' : 'Replace'}
        onCancel={() => setChipConfirm(null)}
        onConfirm={() => {
          setChipConfirm(null);
          saveEditing(true);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  centerFill: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 32, paddingBottom: 32, gap: 16 },

  header: { alignItems: 'center', marginBottom: 2 },
  name: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  breed: { color: COLORS.primary, fontSize: 16, fontWeight: '700', marginTop: 2 },
  photoHint: { color: COLORS.muted, fontSize: 12, marginTop: 6, textAlign: 'center', paddingHorizontal: 24 },
  removePhotoText: { color: COLORS.copper, fontSize: 12, fontWeight: '700', marginTop: 4 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 19,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  cardTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', flex: 1 },

  editPill: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editActions: { flexDirection: 'row', gap: 8 },
  ghostBtn: { borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: COLORS.sand },
  ghostBtnText: { color: COLORS.muted, fontSize: 13, fontWeight: '800' },
  primaryBtn: {
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 7,
    backgroundColor: COLORS.primary,
    minWidth: 56,
    alignItems: 'center',
  },
  primaryBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.75 },
});
