import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { calendarDate, calendarMonth, monthCells } from '../services/historyCalendar';
import { COLORS } from '../theme/colors';
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// `max` (optional, YYYY-MM-DD): later days are greyed out and can't be picked.
export default function HistoryCalendar({ value, onSelect, onClose, max }) {
  const [visible, setVisible] = useState(() => calendarMonth(value));
  const move = (months) =>
    setVisible((previous) => {
      const date = new Date(previous.year, previous.month + months, 1);
      return date.getFullYear() >= 1000 && date.getFullYear() <= 9999
        ? { year: date.getFullYear(), month: date.getMonth() }
        : previous;
    });
  return (
    <View style={styles.calendar}>
      <View style={styles.navigation}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => move(-1)}
          style={styles.control}
        >
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          {MONTHS[visible.month]} {visible.year}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => move(1)}
          style={styles.control}
        >
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      </View>
      <View style={styles.navigation}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous year"
          onPress={() => move(-12)}
          style={styles.yearControl}
        >
          <Text style={styles.link}>‹ Year</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setVisible(calendarMonth(''))} style={styles.yearControl}>
          <Text style={styles.link}>This month</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next year"
          onPress={() => move(12)}
          style={styles.yearControl}
        >
          <Text style={styles.link}>Year ›</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {WEEK.map((day) => (
          <View key={day} style={styles.cell}>
            <Text style={styles.week}>{day}</Text>
          </View>
        ))}
        {monthCells(visible.year, visible.month).map((day, index) => {
          const date = day ? calendarDate(visible.year, visible.month, day) : '';
          const disabled = !!max && date > max;
          return day ? (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={date}
              accessibilityState={{ selected: value === date, disabled }}
              disabled={disabled}
              onPress={() => onSelect(date)}
              style={[styles.cell, value === date && styles.selected]}
            >
              <Text style={[styles.day, value === date && styles.selectedText, disabled && styles.disabledDay]}>
                {day}
              </Text>
            </Pressable>
          ) : (
            <View key={index} style={styles.cell} />
          );
        })}
      </View>
      <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
        <Text style={styles.link}>Close calendar</Text>
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  calendar: {
    padding: 8,
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  control: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 30, color: COLORS.primary },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: COLORS.ink },
  yearControl: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  link: { fontSize: 13, color: COLORS.primary, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  week: { fontSize: 11, color: COLORS.muted },
  day: { fontSize: 15, color: COLORS.ink },
  selected: { backgroundColor: COLORS.primary },
  selectedText: { color: COLORS.white, fontWeight: '800' },
  disabledDay: { color: COLORS.track },
  close: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
