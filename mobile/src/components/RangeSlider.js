import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

const THUMB = 28;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const snap = (value, step, min, max) => clamp(Math.round((value - min) / step) * step + min, min, max);

// Two-handle slider for a minimum and maximum (e.g. points). Touching the track
// moves whichever handle is nearer; dragging moves it. Like DailyGoalSlider, the
// PanResponder is created once and reads current props through a ref, so a drag
// isn't dropped when the parent re-renders.
export default function RangeSlider({ min = 0, max, low, high, step = 10, onChange, unit = 'pts', label = 'Points' }) {
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const active = useRef('high');
  const startValue = useRef(0);
  const propsRef = useRef();
  propsRef.current = { min, max, low, high, step, onChange };

  const span = Math.max(max - min, step);
  const ratio = (value) => clamp((value - min) / span, 0, 1);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const p = propsRef.current;
        const s = Math.max(p.max - p.min, p.step);
        const x = evt.nativeEvent?.locationX;
        if (!widthRef.current || !Number.isFinite(x)) return;
        const touched = p.min + clamp(x / widthRef.current, 0, 1) * s;
        // Nearer handle; on a tie (handles together) move the one that has room in that direction.
        const toLow = Math.abs(touched - p.low);
        const toHigh = Math.abs(touched - p.high);
        active.current = toLow < toHigh || (toLow === toHigh && touched < p.low) ? 'low' : 'high';
        const value = snap(touched, p.step, p.min, p.max);
        startValue.current = value;
        if (active.current === 'low') p.onChange(Math.min(value, p.high), p.high);
        else p.onChange(p.low, Math.max(value, p.low));
      },
      onPanResponderMove: (evt, gesture) => {
        const p = propsRef.current;
        if (!widthRef.current) return;
        const s = Math.max(p.max - p.min, p.step);
        const value = snap(startValue.current + (gesture.dx / widthRef.current) * s, p.step, p.min, p.max);
        if (active.current === 'low') p.onChange(Math.min(value, p.high), p.high);
        else p.onChange(p.low, Math.max(value, p.low));
      },
    }),
  ).current;

  // Screen readers: each handle is adjustable by one step at a time.
  const adjust =
    (which) =>
    ({ nativeEvent }) => {
      const delta = nativeEvent.actionName === 'increment' ? step : -step;
      if (which === 'low') onChange(clamp(low + delta, min, high), high);
      else onChange(low, clamp(high + delta, low, max));
    };
  const thumbA11y = (which, value) => ({
    accessible: true,
    accessibilityRole: 'adjustable',
    accessibilityLabel: `${which === 'low' ? 'Minimum' : 'Maximum'} ${label.toLowerCase()}`,
    accessibilityValue: { min, max, now: value, text: `${value.toLocaleString()} ${unit}` },
    accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: adjust(which),
  });

  return (
    <View style={styles.wrap}>
      <View style={styles.valueRow}>
        <Text style={styles.value}>
          {low.toLocaleString()} – {high.toLocaleString()} {unit}
        </Text>
        <Text style={styles.range}>
          {min.toLocaleString()}–{max.toLocaleString()}
        </Text>
      </View>
      <View
        style={styles.touchArea}
        onLayout={(e) => {
          widthRef.current = e.nativeEvent.layout.width;
          setWidth(e.nativeEvent.layout.width);
        }}
        {...panResponder.panHandlers}
      >
        <View style={styles.track} pointerEvents="none" />
        <View
          pointerEvents="none"
          style={[styles.fill, { left: `${ratio(low) * 100}%`, width: `${(ratio(high) - ratio(low)) * 100}%` }]}
        />
        {width > 0 ? (
          <>
            <View
              pointerEvents="none"
              {...thumbA11y('low', low)}
              style={[styles.thumb, { left: ratio(low) * width - THUMB / 2 }]}
            />
            <View
              pointerEvents="none"
              {...thumbA11y('high', high)}
              style={[styles.thumb, { left: ratio(high) * width - THUMB / 2 }]}
            />
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8 },
  valueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 },
  value: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  range: { color: COLORS.muted, fontSize: 12 },
  touchArea: { height: 44, justifyContent: 'center', marginHorizontal: THUMB / 2 },
  track: { height: 6, borderRadius: 3, backgroundColor: COLORS.track },
  fill: { position: 'absolute', height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: COLORS.white,
    borderWidth: 3,
    borderColor: COLORS.primary,
    top: (44 - THUMB) / 2,
  },
});
