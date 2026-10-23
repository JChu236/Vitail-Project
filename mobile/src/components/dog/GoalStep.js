import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import DailyGoalSlider from '../DailyGoalSlider';
import { FormError } from '../FormField';
import { COLORS } from '../../theme/colors';

// The last step of dog setup: the suggested daily goal (from the dog's breed,
// age and weight), adjustable with a slider, then Save & Continue.
//  suggestion, range  from suggestWalkGoal / suggestWalkGoalRange
//  goalKm             the chosen goal; onGoalChange(km) changes it
export default function GoalStep({ suggestion, range, goalKm, onGoalChange, formError, saving, onBack, onFinish }) {
  return (
    <>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>LAST STEP</Text>
        <Text style={styles.title}>Here's a suggested daily goal</Text>
        <Text style={styles.subtitle}>
          Based on your dog's breed, age and weight.{' '}
          {suggestion?.isUpperLimit
            ? 'This is a daily maximum — walk up to this much.'
            : 'Aim for about this much each day.'}{' '}
          You can adjust it with the slider below.
        </Text>
      </View>

      <View style={styles.card}>
        {formError ? <FormError message={formError} /> : null}

        {range && suggestion ? (
          <DailyGoalSlider
            minKm={range.min}
            maxKm={range.max}
            suggestedKm={suggestion.km}
            valueKm={goalKm}
            onChange={onGoalChange}
            step={0.125}
          />
        ) : null}

        {suggestion?.notes?.length ? (
          <View style={styles.notesBlock}>
            {suggestion.notes.map((note) => (
              <Text key={note} style={styles.noteText}>
                • {note}
              </Text>
            ))}
          </View>
        ) : null}

        <Text style={styles.helperText}>
          This is a guideline, not veterinary advice. Check with a vet for puppies, seniors, or dogs with health
          conditions.
        </Text>

        <View style={styles.editActions}>
          <Pressable
            onPress={onBack}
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
            onPress={onFinish}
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
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: 20 },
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

  notesBlock: { gap: 4 },
  noteText: { color: COLORS.muted, fontSize: 12, lineHeight: 17 },
  helperText: { color: COLORS.muted, fontSize: 11, lineHeight: 16 },

  editActions: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  ghostBtn: {
    borderRadius: 16,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.sand,
  },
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
