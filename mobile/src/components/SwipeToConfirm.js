import { useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

// Swipe the circle to the right to confirm (collecting a reward, sending a
// check-in). Releasing before ~72% of the way springs it back.
export default function SwipeToConfirm({
  onComplete,
  disabled = false,
  label = 'Swipe to collect',
  busyLabel = 'Collecting…',
  accessibilityLabel = 'Swipe to collect reward',
  disabledAccessibilityLabel = 'Reward already collected',
  accessibilityHint = 'Swipe the circle to the right to confirm collection',
  style,
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [completing, setCompleting] = useState(false);
  // Animated on the JS side (useNativeDriver: false): the copper fill behind the
  // circle animates its width, which Android's native animation driver can't do.
  const slideX = useRef(new Animated.Value(0)).current;
  const maxSlideRef = useRef(0);
  const completingRef = useRef(false);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const thumbSize = 58;
  const horizontalPadding = 5;
  const maxSlide = Math.max(
    trackWidth - thumbSize - horizontalPadding * 2,
    0
  );
  maxSlideRef.current = maxSlide;

  const setCompletionState = (value) => {
    completingRef.current = value;
    setCompleting(value);
  };

  const resetSlider = () => {
    setCompletionState(false);
    Animated.spring(slideX, {
      toValue: 0,
      useNativeDriver: false,
      friction: 7,
      tension: 80,
    }).start();
  };

  const finishCollection = () => {
    const slideDistance = maxSlideRef.current;
    if (disabledRef.current || completingRef.current || slideDistance <= 0) return;

    setCompletionState(true);
    Animated.timing(slideX, {
      toValue: slideDistance,
      duration: 180,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        // onComplete may return a promise; if it fails, let the user try again.
        Promise.resolve(onCompleteRef.current()).then(
          (result) => { if (result === false) resetSlider(); },
          () => resetSlider(),
        );
      }
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabledRef.current && !completingRef.current,
      onMoveShouldSetPanResponder: (_, gestureState) =>
        !disabledRef.current && !completingRef.current && Math.abs(gestureState.dx) > 4,
      onPanResponderMove: (_, gestureState) => {
        const slideDistance = maxSlideRef.current;
        if (disabledRef.current || completingRef.current || slideDistance <= 0) return;
        const next = Math.min(Math.max(gestureState.dx, 0), slideDistance);
        slideX.setValue(next);
      },
      onPanResponderRelease: (_, gestureState) => {
        const slideDistance = maxSlideRef.current;
        if (disabledRef.current || completingRef.current || slideDistance <= 0) return;

        const releasePosition = Math.min(
          Math.max(gestureState.dx, 0),
          slideDistance
        );
        const threshold = slideDistance * 0.72;

        if (releasePosition >= threshold) {
          finishCollection();
        } else {
          resetSlider();
        }
      },
      onPanResponderTerminate: resetSlider,
    })
  ).current;

  const handleLayout = (event) => {
    const width = event.nativeEvent.layout.width;
    setTrackWidth(width);
    maxSlideRef.current = Math.max(
      width - thumbSize - horizontalPadding * 2,
      0
    );
    slideX.setValue(0);
    setCompletionState(false);
  };

  const progressWidth = Animated.add(
    slideX,
    thumbSize + horizontalPadding
  );
  const swipeTextColor = slideX.interpolate({
    inputRange: [0, Math.max(maxSlide, 1)],
    outputRange: [COLORS.primary, COLORS.white],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={[styles.swipeTrack, disabled && styles.swipeTrackDisabled, style]}
      onLayout={handleLayout}
      accessibilityRole="button"
      accessibilityLabel={disabled ? disabledAccessibilityLabel : accessibilityLabel}
      accessibilityHint={accessibilityHint}
    >
      <Animated.Text style={[styles.swipeText, { color: swipeTextColor }]}>
        {completing ? busyLabel : label}
      </Animated.Text>

      <Animated.View
        pointerEvents="none"
        style={[styles.swipeProgress, { width: progressWidth }]}
      />

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.swipeThumb,
          { transform: [{ translateX: slideX }] },
          (disabled || completing) && styles.swipeThumbDisabled,
        ]}
      >
        <Text style={styles.swipeThumbIcon}>›</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  swipeTrack: {
    height: 64,
    borderRadius: 32,
    marginTop: 18,
    borderWidth: 2,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  swipeTrackDisabled: {
    opacity: 0.55,
  },
  swipeText: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    zIndex: 1,
  },
  swipeProgress: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: COLORS.primary,
    borderRadius: 32,
  },
  swipeThumb: {
    position: 'absolute',
    left: 5,
    top: 1,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    shadowColor: COLORS.ink,
    shadowOpacity: 0.16,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  swipeThumbDisabled: {
    backgroundColor: COLORS.successText,
  },
  swipeThumbIcon: {
    color: COLORS.white,
    fontSize: 42,
    lineHeight: 42,
    fontWeight: '300',
    marginTop: -4,
  },
});
