import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';

const COLORS = {
  blue: '#0F4C81',
  copper: '#CD533B',
  ink: '#263238',
  muted: '#687078',
  track: '#DDD9D0',
  white: '#FFFFFF',
};

const THUMB_SIZE = 26;

function roundToStep(value, step, min, max) {
  const stepped = Math.round((value - min) / step) * step + min;
  return Math.min(max, Math.max(min, Number(stepped.toFixed(3))));
}

// Up to 3 decimals (enough for 0.125 steps), trimmed of trailing zeros.
function formatKm(value) {
  return Number(value.toFixed(3)).toString();
}

// Native (iOS/Android) slider — no slider library in the project. The
// PanResponder is created exactly once (via useRef) and reads every prop it
// needs through `propsRef`, which is kept current on every render. Creating
// a *new* PanResponder on every render (an earlier version of this file did)
// can hand the gesture system a different handler object mid-drag, which is
// enough to drop the in-progress gesture after the first move. This is the
// documented-correct pattern: stable responder, fresh values via ref.
export default function DailyGoalSlider({ minKm, maxKm, suggestedKm, valueKm, onChange, step = 0.5 }) {
  const [trackWidth, setTrackWidth] = useState(0);
  const widthRef = useRef(0);
  const startRatioRef = useRef(0);
  const propsRef = useRef();
  propsRef.current = { minKm, maxKm, valueKm, onChange, step };

  const span = Math.max(maxKm - minKm, step);
  const valueRatio = Math.min(1, Math.max(0, (valueKm - minKm) / span));
  const suggestedRatio = Math.min(1, Math.max(0, (suggestedKm - minKm) / span));

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: (evt) => {
        const { minKm: min, maxKm: max, step: s, valueKm: value, onChange: cb } = propsRef.current;
        const localSpan = Math.max(max - min, s);
        startRatioRef.current = Math.min(1, Math.max(0, (value - min) / localSpan));
        const x = evt.nativeEvent?.locationX;
        if (widthRef.current && Number.isFinite(x)) {
          const ratio = Math.min(1, Math.max(0, x / widthRef.current));
          startRatioRef.current = ratio;
          cb(roundToStep(min + ratio * localSpan, s, min, max));
        }
      },
      onPanResponderMove: (evt, gestureState) => {
        if (!widthRef.current) return;
        const { minKm: min, maxKm: max, step: s, onChange: cb } = propsRef.current;
        const localSpan = Math.max(max - min, s);
        const ratio = Math.min(1, Math.max(0, startRatioRef.current + gestureState.dx / widthRef.current));
        cb(roundToStep(min + ratio * localSpan, s, min, max));
      },
    }),
  ).current;

  return (
    <View style={styles.wrap}>
      <View style={styles.valueRow}>
        <Text style={styles.value}>{formatKm(valueKm)} km</Text>
        <Text style={styles.range}>{formatKm(minKm)}–{formatKm(maxKm)} km</Text>
      </View>
      <View
        style={styles.trackTouchArea}
        onLayout={(e) => {
          widthRef.current = e.nativeEvent.layout.width;
          setTrackWidth(e.nativeEvent.layout.width);
        }}
        {...panResponder.panHandlers}
      >
        <View style={styles.trackBase} pointerEvents="none" />
        <View style={[styles.fill, { width: `${valueRatio * 100}%` }]} pointerEvents="none" />
        {trackWidth > 0 ? (
          <View
            style={[styles.suggestedMarker, { left: suggestedRatio * trackWidth - 1 }]}
            pointerEvents="none"
          />
        ) : null}
        {trackWidth > 0 ? (
          <View
            style={[styles.thumb, { left: valueRatio * trackWidth - THUMB_SIZE / 2 }]}
            pointerEvents="none"
          />
        ) : null}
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
  trackTouchArea: { height: 36, justifyContent: 'center' },
  trackBase: { position: 'absolute', left: 0, right: 0, height: 8, borderRadius: 4, backgroundColor: COLORS.track },
  fill: { position: 'absolute', height: 8, borderRadius: 4, backgroundColor: COLORS.blue, left: 0 },
  suggestedMarker: { position: 'absolute', top: 4, width: 2, height: 16, backgroundColor: COLORS.copper },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: COLORS.white,
    borderWidth: 3,
    borderColor: COLORS.blue,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  caption: { color: COLORS.muted, fontSize: 12 },
});
