import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import HistoryCalendar from '../HistoryCalendar';
import RangeSlider from '../RangeSlider';
import { formatDateTyping, fromIsoDate, normalizeDateInput, toIsoDate } from '../../services/historyCalendar';
import { EMPTY_HISTORY_RANGE, compileHistoryRange } from '../../services/historyFilters';
import { COLORS } from '../../theme/colors';

const DATE_FIELDS = [
  ['from', 'From date'],
  ['to', 'To date (inclusive)'],
];
const POINT_KINDS = [
  ['earned', 'Points earned'],
  ['spent', 'Points spent'],
];
const SLIDER_STEP = 10;

// The "Date & points" filter for History. Edits a draft of `current` and only
// hands it back through onApply(normalized) once it's valid. Give it a new `key`
// each time it opens so it starts from `current` again.
//  pointsTop  the top of the points slider (from sliderMax)
export default function HistoryFilterSheet({ visible, current, pointsTop, onApply, onClose }) {
  const [draftRange, setDraftRange] = useState(() => ({
    ...current,
    max: current.max ?? pointsTop,
    min: Math.min(current.min, pointsTop),
  }));
  const [rangeError, setRangeError] = useState('');
  const [calendarField, setCalendarField] = useState(null);

  // Ticking one box unticks the other; ticking the ticked one clears the points filter.
  const toggleKind = (kind) =>
    setDraftRange((previous) => ({
      ...previous,
      kind: previous.kind === kind ? null : kind,
      min: 0,
      max: pointsTop,
    }));

  const apply = () => {
    try {
      const normalized = {
        ...draftRange,
        from: normalizeDateInput(draftRange.from),
        to: normalizeDateInput(draftRange.to),
        // Without a points box ticked there's no points limit.
        ...(draftRange.kind ? {} : { min: 0, max: null }),
      };
      compileHistoryRange(normalized); // throws with a message to show if a date is wrong
      onApply(normalized);
    } catch (failure) {
      setRangeError(failure.message);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.rangeOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView style={styles.rangeDialog} edges={['bottom']}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.rangeForm}>
            <Text accessibilityRole="header" style={styles.rangeTitle}>
              Date & points
            </Text>
            <Text style={styles.note}>Dates are DD/MM/YYYY in your device timezone. Leave a date blank for any.</Text>
            {DATE_FIELDS.map(([key, label]) => (
              <View key={key} style={styles.rangeField}>
                <Text style={styles.detail}>{label}</Text>
                <View style={styles.dateInputRow}>
                  <TextInput
                    accessibilityLabel={label}
                    value={draftRange[key]}
                    placeholder="DD/MM/YYYY"
                    placeholderTextColor={COLORS.muted}
                    keyboardType="number-pad"
                    autoCorrect={false}
                    style={[styles.rangeInput, styles.dateInput]}
                    maxLength={10}
                    onFocus={() => setCalendarField(null)}
                    onChangeText={(value) => {
                      setDraftRange((previous) => ({ ...previous, [key]: formatDateTyping(value) }));
                      setRangeError('');
                    }}
                    onBlur={() =>
                      setDraftRange((previous) => ({ ...previous, [key]: normalizeDateInput(previous[key]) }))
                    }
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Choose ${label.toLowerCase()} in calendar`}
                    accessibilityState={{ expanded: calendarField === key }}
                    onPress={() => {
                      Keyboard.dismiss();
                      setCalendarField((previous) => (previous === key ? null : key));
                    }}
                    style={styles.calendarIcon}
                  >
                    <Svg width={24} height={24} viewBox="0 0 24 24">
                      <Path
                        d="M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2zM7 2v5M17 2v5M3 10h18"
                        fill="none"
                        stroke={COLORS.primary}
                        strokeWidth={1.8}
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </Pressable>
                </View>
                {calendarField === key ? (
                  <HistoryCalendar
                    key={key}
                    value={toIsoDate(draftRange[key])}
                    onSelect={(iso) => {
                      setDraftRange((previous) => ({ ...previous, [key]: fromIsoDate(iso) }));
                      setRangeError('');
                      setCalendarField(null);
                    }}
                    onClose={() => setCalendarField(null)}
                  />
                ) : null}
              </View>
            ))}

            <Text style={[styles.detail, styles.pointsHeading]}>Points</Text>
            <Text style={styles.note}>Tick one to filter by how many points were earned or spent.</Text>
            <View style={styles.kindRow}>
              {POINT_KINDS.map(([kind, label]) => {
                const checked = draftRange.kind === kind;
                return (
                  <Pressable
                    key={kind}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    aria-checked={checked}
                    accessibilityLabel={label}
                    onPress={() => toggleKind(kind)}
                    style={[styles.kindOption, checked && styles.kindOptionChecked]}
                  >
                    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                      {checked ? <Text style={styles.checkmark}>✓</Text> : null}
                    </View>
                    <Text style={styles.kindLabel}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {draftRange.kind ? (
              <RangeSlider
                min={0}
                max={pointsTop}
                step={SLIDER_STEP}
                low={draftRange.min}
                high={draftRange.max ?? pointsTop}
                label={draftRange.kind === 'earned' ? 'Points earned' : 'Points spent'}
                onChange={(low, high) => setDraftRange((previous) => ({ ...previous, min: low, max: high }))}
              />
            ) : null}
            {rangeError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {rangeError}
              </Text>
            ) : null}
            <View style={styles.rangeActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setDraftRange({ ...EMPTY_HISTORY_RANGE, max: pointsTop });
                  setRangeError('');
                  setCalendarField(null);
                }}
                style={styles.actionButton}
              >
                <Text style={styles.link}>Reset</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onClose} style={styles.actionButton}>
                <Text style={styles.link}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={apply} style={[styles.actionButton, styles.selected]}>
                <Text style={styles.selectedText}>Apply</Text>
              </Pressable>
            </View>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  selected: { backgroundColor: COLORS.primary },
  selectedText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  detail: { fontSize: 14, color: COLORS.ink, lineHeight: 22, flexShrink: 1 },
  link: { color: COLORS.primary, fontWeight: '700', fontSize: 14, marginTop: 4 },
  note: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginVertical: 6 },
  error: { color: COLORS.primary },
  rangeOverlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: COLORS.backdrop },
  rangeDialog: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  rangeForm: { padding: 20 },
  rangeTitle: { fontSize: 22, fontWeight: '800', color: COLORS.ink },
  rangeField: { marginTop: 12 },
  pointsHeading: { marginTop: 16, fontWeight: '800' },
  kindRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  kindOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  kindOptionChecked: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  checkmark: { color: COLORS.white, fontSize: 14, fontWeight: '900', lineHeight: 16 },
  kindLabel: { color: COLORS.ink, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  dateInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  dateInput: { flex: 1 },
  rangeInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
    fontSize: 16,
    color: COLORS.ink,
    backgroundColor: COLORS.white,
  },
  calendarIcon: {
    width: 46,
    height: 46,
    marginTop: 4,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rangeActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
  actionButton: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: COLORS.white },
});
