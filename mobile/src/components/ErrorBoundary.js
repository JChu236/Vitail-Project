import { Component } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

// If a screen crashes while drawing, shows "Something went wrong" with a way
// back, instead of a blank white screen. Walks, points and claims are already
// saved, so trying again just redraws the app from them.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.screen} accessibilityRole="alert">
        <View style={styles.icon}>
          <Ionicons name="paw" size={34} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.body}>
          Vitail hit a problem showing this screen. Your walks and points are safe. Try again, and if it keeps
          happening, close and reopen the app.
        </Text>
        <Pressable
          onPress={() => this.setState({ failed: false })}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.parchment,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: { color: COLORS.ink, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  body: { color: COLORS.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 360 },
  button: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  buttonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.85 },
});
