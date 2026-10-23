import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import BreedPicker from '../BreedPicker';
import BirthdayField from '../BirthdayField';
import FormField, { formStyles } from '../FormField';
import { cleanDecimalInput, cleanNameInput } from '../../services/dogForm';
import { formatMicrochip, normalizeMicrochip } from '../../services/microchip';
import { MAX_DOG_NAME } from '../../services/names';
import { COLORS } from '../../theme/colors';

// Editing the dog's details on Dog profile. `draft` is the edited copy and
// `onChange(update)` changes it (update is a function of the previous draft).
// A confirmed microchip ID is shown but can't be changed.
//  birthdayProblem / chipProblem  messages to show under those fields
//  onClearProblems                called when either field is edited
export default function DogDetailsForm({ draft, onChange, microchip, birthdayProblem, chipProblem, onClearProblems }) {
  const [pickerVisible, setPickerVisible] = useState(false);
  const chipLocked = microchip.status === 'verified';
  return (
    <View style={styles.form}>
      <FormField label="Name">
        <TextInput
          style={formStyles.input}
          value={draft.name}
          onChangeText={(v) => onChange((d) => ({ ...d, name: cleanNameInput(v) }))}
          placeholder="Dog's name"
          maxLength={MAX_DOG_NAME}
          placeholderTextColor={COLORS.muted}
          autoCapitalize="words"
        />
      </FormField>
      <FormField label="Breed">
        <Pressable style={formStyles.input} onPress={() => setPickerVisible(true)} accessibilityRole="button">
          <Text style={{ color: draft.breedId ? COLORS.ink : COLORS.muted, fontSize: 15 }}>
            {draft.breedId === 'other'
              ? draft.customBreedName || 'Other / not listed'
              : draft.breedName || 'Select a breed'}
          </Text>
        </Pressable>
      </FormField>
      <FormField label="Birthday">
        <BirthdayField
          value={draft.birthday}
          onChange={(v) => {
            onChange((d) => ({ ...d, birthday: v }));
            onClearProblems();
          }}
          inputStyle={formStyles.input}
          error={!!birthdayProblem}
        />
        {birthdayProblem ? <Text style={styles.errorText}>{birthdayProblem}</Text> : null}
      </FormField>
      <FormField label="Microchip ID">
        {chipLocked ? (
          <View style={styles.lockedChip}>
            <Text style={styles.lockedChipNumber}>{formatMicrochip(microchip.number)}</Text>
            <Text style={styles.helperText}>Confirmed, so it can't be changed.</Text>
          </View>
        ) : (
          <>
            <TextInput
              style={[formStyles.input, chipProblem && styles.inputError]}
              value={formatMicrochip(draft.microchip)}
              onChangeText={(v) => {
                onChange((d) => ({ ...d, microchip: normalizeMicrochip(v) }));
                onClearProblems();
              }}
              keyboardType="number-pad"
              placeholder="15 digits, e.g. 985 141 000 123 456"
              placeholderTextColor={COLORS.muted}
              accessibilityLabel="Microchip ID"
            />
            <Text style={styles.helperText}>
              Needed to claim rewards. It stays pending until we confirm it; until then you can replace it, or clear it
              to remove it.
            </Text>
          </>
        )}
        {chipProblem ? <Text style={styles.errorText}>{chipProblem}</Text> : null}
      </FormField>
      <FormField label="Weight (kg)">
        <TextInput
          style={formStyles.input}
          value={String(draft.weightKg)}
          onChangeText={(v) => onChange((d) => ({ ...d, weightKg: cleanDecimalInput(v) }))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={COLORS.muted}
        />
      </FormField>
      <BreedPicker
        visible={pickerVisible}
        initialValue={draft}
        onClose={() => setPickerVisible(false)}
        onSelect={(result) => {
          onChange((d) => ({ ...d, ...result }));
          setPickerVisible(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  errorText: { color: COLORS.copper, fontSize: 12, fontWeight: '700' },
  inputError: { borderColor: COLORS.copper },
  lockedChip: {
    backgroundColor: COLORS.successSoft,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 3,
  },
  lockedChipNumber: { color: COLORS.ink, fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  form: { gap: 14 },
  helperText: { color: COLORS.muted, fontSize: 12 },
});
