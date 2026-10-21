import { useMemo, useRef } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

const ACTION_WIDTH = 88;

export default function SwipeWalkRecord({ children, onDelete, disabled }) {
  const offset = useRef(new Animated.Value(0)).current;
  const opened = useRef(false);
  const start = useRef(0);
  const settle = (open) => {
    opened.current = open;
    Animated.timing(offset, { toValue: open ? -ACTION_WIDTH : 0, duration: 160, useNativeDriver: false }).start();
  };
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !disabled && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderGrant: () => {
      offset.stopAnimation();
      start.current = opened.current ? -ACTION_WIDTH : 0;
    },
    onPanResponderMove: (_, g) => offset.setValue(Math.max(-ACTION_WIDTH, Math.min(0, start.current + g.dx))),
    onPanResponderRelease: (_, g) => settle(g.vx < -0.4 || (g.vx <= 0.4 && start.current + g.dx < -ACTION_WIDTH / 2)),
    onPanResponderTerminate: () => settle(opened.current),
  }), [disabled, offset]);
  return (
    <View style={styles.container}>
      <Pressable disabled={disabled} onPress={onDelete} accessibilityRole="button" accessibilityLabel="Delete walk record" style={styles.remove}>
        <Text style={styles.removeText}>Delete</Text>
      </Pressable>
      <Animated.View {...responder.panHandlers} style={{ backgroundColor: '#FFFCF7', transform: [{ translateX: offset }] }}
        accessibilityActions={[{ name: 'delete', label: 'Delete walk record' }]}
        onAccessibilityAction={({ nativeEvent }) => { if (!disabled && nativeEvent.actionName === 'delete') onDelete(); }}>
        {children}
        {Platform.OS === 'web' ? <Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel="Show walk actions" onPress={() => settle(!opened.current)} style={styles.webAction}><Text>•••</Text></Pressable> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden', borderRadius: 18, marginBottom: 14, backgroundColor: '#CD533B' },
  remove: { position: 'absolute', right: 0, top: 0, bottom: 0, width: ACTION_WIDTH, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#fff', fontWeight: '800' },
  webAction: { alignSelf: 'flex-end', marginRight: 12, marginBottom: 12, padding: 8, backgroundColor: '#E2DED5', borderRadius: 12 },
});
