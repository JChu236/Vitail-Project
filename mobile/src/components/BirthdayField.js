import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import HistoryCalendar from './HistoryCalendar';
import { formatDateTyping, fromIsoDate, normalizeDateInput, toIsoDate } from '../services/historyCalendar';
import { ageInMonths, formatDogAge, todayIso } from '../services/dogAge';
import { COLORS } from '../theme/colors';

// The dog's birthday: typed as DD/MM/YYYY or picked from the same calendar as the
// History filter. The age underneath is worked out from it and can't be edited.
export default function BirthdayField({ value, onChange, inputStyle, error }) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const iso = toIsoDate(value);
  const months = iso ? ageInMonths(iso) : null;

  return (
    <View>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Birthday"
          value={value}
          placeholder="DD/MM/YYYY"
          placeholderTextColor={COLORS.muted}
          keyboardType="number-pad"
          autoCorrect={false}
          maxLength={10}
          style={[inputStyle, styles.input, error && styles.inputError]}
          onFocus={() => setCalendarOpen(false)}
          onChangeText={(text) => onChange(formatDateTyping(text))}
          onBlur={() => onChange(normalizeDateInput(value))}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose birthday in calendar"
          accessibilityState={{ expanded: calendarOpen }}
          onPress={() => {
            Keyboard.dismiss();
            setCalendarOpen((open) => !open);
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
      {calendarOpen ? (
        <HistoryCalendar
          value={iso}
          max={todayIso()}
          onSelect={(picked) => {
            onChange(fromIsoDate(picked));
            setCalendarOpen(false);
          }}
          onClose={() => setCalendarOpen(false)}
        />
      ) : null}
      <Text style={styles.age}>Age: {months === null ? '—' : formatDogAge(months)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1 },
  inputError: { borderColor: COLORS.copper },
  calendarIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.parchment,
    borderWidth: 1,
    borderColor: COLORS.track,
  },
  age: { color: COLORS.muted, fontSize: 13, fontWeight: '700', marginTop: 6 },
});
