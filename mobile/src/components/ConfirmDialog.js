import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

// A pop-up that asks before doing something, or explains why it can't be done:
// claiming a reward, cancelling a claim, replacing a microchip ID, rewards locked.
//  confirmLabel  the main button; leave it out for a message with just one button
//  busy          while the confirmed action runs: both buttons are disabled and
//                the main one shows `busyLabel`
//  error         shown in red above the buttons
export default function ConfirmDialog({
  visible,
  title,
  body,
  error,
  cancelLabel = 'Cancel',
  confirmLabel,
  busy = false,
  busyLabel,
  onCancel,
  onConfirm,
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => !busy && onCancel()}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityRole="alert">
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              disabled={busy}
              style={({ pressed }) => [styles.button, styles.cancelButton, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            {confirmLabel ? (
              <Pressable
                onPress={onConfirm}
                disabled={busy}
                style={({ pressed }) => [styles.button, styles.confirmButton, (busy || pressed) && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.confirmText}>{busy && busyLabel ? busyLabel : confirmLabel}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: COLORS.backdrop, justifyContent: 'center', padding: 24 },
  card: { backgroundColor: COLORS.card, borderRadius: 22, padding: 20, gap: 10 },
  title: { color: COLORS.ink, fontSize: 19, fontWeight: '800' },
  body: { color: COLORS.ink, fontSize: 14, lineHeight: 20 },
  error: { color: COLORS.danger, fontSize: 14, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  button: { flex: 1, minHeight: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cancelButton: { backgroundColor: COLORS.sand },
  cancelText: { color: COLORS.muted, fontSize: 15, fontWeight: '800' },
  confirmButton: { backgroundColor: COLORS.primary },
  confirmText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
  pressed: { opacity: 0.8 },
});
