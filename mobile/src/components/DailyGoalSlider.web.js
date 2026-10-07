import { Text, View, StyleSheet } from 'react-native';

const COLORS = {
  blue: '#0F4C81',
  copper: '#CD533B',
  ink: '#263238',
  muted: '#687078',
  track: '#DDD9D0',
};

// Up to 3 decimals (enough for 0.125 steps), trimmed of trailing zeros.
function formatKm(value) {
  return Number(value.toFixed(3)).toString();
}

// Web build of the daily-goal slider. Metro resolves this file automatically
// for `--platform web` (the `.web.js` suffix wins over the plain `.js`
// sibling). A real <input type="range"> is used instead of PanResponder
// here — PanResponder's drag tracking on react-native-web is unreliable once
// the pointer moves over a sibling/overlay element, which made the custom
// native-style slider (see DailyGoalSlider.js) not respond to drags in the
// browser. A native range input has no such problem; the browser owns the
// whole drag gesture itself.
export default function DailyGoalSlider({ minKm, maxKm, suggestedKm, valueKm, onChange, step = 0.5 }) {
  const span = Math.max(maxKm - minKm, step);
  const suggestedRatio = Math.min(1, Math.max(0, (suggestedKm - minKm) / span));

  return (
    <View style={styles.wrap}>
      <View style={styles.valueRow}>
        <Text style={styles.value}>{formatKm(valueKm)} km</Text>
        <Text style={styles.range}>{formatKm(minKm)}–{formatKm(maxKm)} km</Text>
      </View>
      <View style={styles.trackWrap}>
        <View style={[styles.suggestedMarker, { left: `${suggestedRatio * 100}%` }]} />
        <input
          type="range"
          min={minKm}
          max={maxKm}
          step={step}
          value={valueKm}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            width: '100%',
            margin: 0,
            accentColor: COLORS.blue,
            cursor: 'pointer',
            position: 'relative',
            zIndex: 1,
          }}
        />
      </View>
      <Text style={styles.caption}>Suggested: {formatKm(suggestedKm)} km</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  valueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  value: { color: COLORS.ink, fontSize: 22, fontWeight: '800' },
  range: { color: COLORS.muted, fontSize: 12 },
  trackWrap: { justifyContent: 'center', height: 28 },
  suggestedMarker: {
    position: 'absolute',
    top: 4,
    width: 2,
    height: 16,
    backgroundColor: COLORS.copper,
    zIndex: 0,
  },
  caption: { color: COLORS.muted, fontSize: 12 },
});
