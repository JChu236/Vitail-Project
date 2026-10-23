import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DailyGoalSlider from '../DailyGoalSlider';
import ProgressBar from '../ProgressBar';
import { useWalk } from '../../context/WalkContext';
import { useDogProfile } from '../../context/DogProfileContext';
import { suggestWalkGoal, suggestWalkGoalRange } from '../../services/walkGoal';
import { COLORS } from '../../theme/colors';

// The Daily Goal card on Home: today's progress towards the goal, and changing
// the goal with a slider (suggested from the dog's breed, age and weight). Once
// today's goal is met it's locked until tomorrow.
export default function DailyGoalCard() {
  const { dailyMeters, dailyGoalKm: dailyGoal, setDailyGoalKm, goalLocked, todayActive } = useWalk();
  const { dog } = useDogProfile();

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(dailyGoal);

  // The dog's traits for the goal suggestion, worked out again only when one changes.
  const { breedId, isBrachycephalic, ageMonths, weightKg, exerciseLevel } = dog;
  const goalTraits = useMemo(
    () => ({
      breedId,
      isBrachycephalic: breedId === 'other' ? isBrachycephalic : undefined,
      ageMonths,
      weightKg,
      exerciseLevel,
    }),
    [breedId, isBrachycephalic, ageMonths, weightKg, exerciseLevel],
  );
  const suggestion = useMemo(() => suggestWalkGoal(goalTraits), [goalTraits]);
  const goalRange = useMemo(() => suggestWalkGoalRange(goalTraits), [goalTraits]);

  // Tapping the lock (or edit, if it just got locked) explains why it can't change.
  const [goalLockedNote, setGoalLockedNote] = useState(false);
  const lockedNoteTimer = useRef(null);
  function showGoalLockedNote() {
    setGoalLockedNote(true);
    clearTimeout(lockedNoteTimer.current);
    lockedNoteTimer.current = setTimeout(() => setGoalLockedNote(false), 5000);
  }
  useEffect(() => () => clearTimeout(lockedNoteTimer.current), []);

  function startEditingGoal() {
    if (goalLocked) {
      showGoalLockedNote();
      return;
    }
    setGoalDraft(Math.min(goalRange.max, Math.max(goalRange.min, dailyGoal)));
    setEditingGoal(true);
  }

  function cancelEditingGoal() {
    setEditingGoal(false);
  }

  function saveGoal() {
    setDailyGoalKm(goalDraft);
    setEditingGoal(false);
  }

  const walkedKm = dailyMeters / 1000;
  // The goal card stops counting at the goal (Today's Walk shows the full distance).
  const goalKmShown = Math.min(walkedKm, dailyGoal);
  const goalProgress = walkedKm / dailyGoal;
  const distanceRemaining = Math.max(dailyGoal - walkedKm, 0);
  const goalComplete = todayActive;

  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={styles.goalInfo}>
          <Text style={styles.sectionTitle}>Daily Goal</Text>
          {!editingGoal ? (
            <Text style={styles.goalValue}>
              {goalKmShown.toFixed(1)} <Text style={styles.goalTotal}>/ {dailyGoal} km</Text>
            </Text>
          ) : null}
        </View>
        {editingGoal ? (
          <View style={styles.editActions}>
            <Pressable
              onPress={cancelEditingGoal}
              style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.ghostBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={saveGoal}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.primaryBtnText}>Save</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.goalHeaderActions}>
            {/* Met today: the goal is locked until tomorrow. */}
            {goalLocked ? (
              <Pressable
                onPress={showGoalLockedNote}
                style={({ pressed }) => [styles.editPill, styles.lockedPill, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Daily goal locked until tomorrow"
              >
                <Ionicons name="lock-closed" size={14} color={COLORS.successText} />
              </Pressable>
            ) : (
              <Pressable
                onPress={startEditingGoal}
                style={({ pressed }) => [styles.editPill, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Edit daily goal"
              >
                <Ionicons name="pencil" size={15} color={COLORS.primary} />
              </Pressable>
            )}
            <View style={[styles.goalBadge, goalComplete && styles.goalBadgeComplete]}>
              {goalComplete ? <Ionicons name="checkmark" size={14} color={COLORS.successText} /> : null}
              <Text style={[styles.goalBadgeText, goalComplete && styles.goalBadgeTextComplete]}>
                {goalComplete ? 'Complete' : `${Math.round(distanceRemaining * 1000)} m to go`}
              </Text>
            </View>
          </View>
        )}
      </View>
      {editingGoal ? (
        <View style={styles.goalSliderWrap}>
          <DailyGoalSlider
            minKm={goalRange.min}
            maxKm={goalRange.max}
            suggestedKm={suggestion.km}
            valueKm={goalDraft}
            onChange={setGoalDraft}
            step={0.125}
          />
          {/* The suggestion's advice (puppy, senior, flat-faced, summer...), as in dog setup. */}
          {suggestion.notes.length ? (
            <View style={styles.notesBlock}>
              {suggestion.notes.map((note) => (
                <Text key={note} style={styles.noteText}>
                  • {note}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <>
          <ProgressBar value={goalProgress} color={goalComplete ? COLORS.success : COLORS.primary} />
          <Text style={styles.helperText}>
            {goalLocked ? 'Goal met: +20 pts. You can change your goal again tomorrow.' : 'Hit your goal for +20 pts'}
          </Text>
          {goalLockedNote ? (
            <View style={styles.lockedNote} accessibilityRole="alert" accessibilityLiveRegion="polite">
              <Ionicons name="lock-closed" size={16} color={COLORS.secondary} />
              <Text style={styles.lockedNoteText}>
                You've hit today's goal, so it's locked for the rest of the day. You can change it again tomorrow.
              </Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 19 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 13 },
  sectionTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  goalInfo: { flex: 1 },
  goalValue: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginTop: 3 },
  goalTotal: { color: COLORS.muted, fontSize: 15, fontWeight: '600' },
  goalHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalBadge: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  goalBadgeComplete: { backgroundColor: COLORS.successSoft },
  goalBadgeText: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  goalBadgeTextComplete: { color: COLORS.successText },
  goalSliderWrap: { marginTop: 4, marginBottom: 2, gap: 10 },
  notesBlock: { gap: 4 },
  noteText: { color: COLORS.muted, fontSize: 12, lineHeight: 17 },
  editPill: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedPill: { backgroundColor: COLORS.successSoft },
  lockedNote: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginTop: 10,
    backgroundColor: COLORS.secondarySoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  lockedNoteText: { flex: 1, color: COLORS.ink, fontSize: 13, lineHeight: 18 },
  editActions: { flexDirection: 'row', gap: 8 },
  ghostBtn: { borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: COLORS.sand },
  ghostBtnText: { color: COLORS.muted, fontSize: 13, fontWeight: '800' },
  primaryBtn: { borderRadius: 16, paddingHorizontal: 15, paddingVertical: 7, backgroundColor: COLORS.primary },
  primaryBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.75 },
  helperText: { color: COLORS.muted, fontSize: 12, marginTop: 9 },
});
