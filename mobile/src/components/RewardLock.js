import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMicrochip } from '../services/microchip';
import { COLORS } from '../theme/colors';
import ConfirmDialog from './ConfirmDialog';

// Rewards stay locked until the dog's microchip ID is confirmed. These are shared
// by the cafe list and each cafe's page.

// The "Rewards locked" notice, with a button for the next step: add or update the
// microchip, or see where things are up to (`onExplain` opens VerificationPrompt).
export function LockNote({ microchip, onAddMicrochip, onExplain }) {
  const canAdd = microchip.status === 'none' || microchip.status === 'rejected';
  return (
    <View style={styles.lockNote}>
      <Text style={styles.lockNoteTitle}>Rewards locked</Text>
      <Text style={styles.lockNoteText}>
        {microchip.status === 'pending'
          ? "Your dog's microchip ID is pending. Rewards unlock once it's confirmed."
          : "Rewards unlock once your dog's microchip ID is confirmed."}
      </Text>
      <Pressable
        onPress={canAdd ? onAddMicrochip : onExplain}
        style={({ pressed }) => [styles.lockButton, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.lockButtonText}>
          {microchip.status === 'pending'
            ? 'Check status ›'
            : microchip.status === 'rejected'
              ? 'Update microchip ›'
              : 'Add microchip ›'}
        </Text>
      </Pressable>
    </View>
  );
}

// Shown when someone tries to claim before their dog's microchip is confirmed.
export function VerificationPrompt({ visible, microchip, onClose, onAddMicrochip }) {
  const status = microchip.status;
  const content =
    status === 'pending'
      ? {
          title: 'Microchip pending',
          body: `Your dog's microchip ID (${formatMicrochip(microchip.number)}) is pending. You can claim rewards as soon as it's confirmed.`,
          canAdd: false,
        }
      : status === 'rejected'
        ? {
            title: 'Microchip not confirmed',
            body: `We couldn't confirm your dog's microchip ID.${microchip.reviewNote ? ` ${microchip.reviewNote}` : ''} Check the ID and update it in your dog's profile to unlock rewards.`,
            canAdd: true,
            addLabel: 'Update microchip',
          }
        : status === 'loading'
          ? {
              title: 'Checking your dog',
              body: "We're still loading your dog's verification. Try again in a moment.",
              canAdd: false,
            }
          : {
              title: 'Dog verification needed',
              body: "To claim rewards we need to confirm your dog's microchip ID (15 digits, on their registration papers or from your vet). You can add it in your dog's profile.",
              canAdd: true,
              addLabel: 'Add microchip',
            };
  return (
    <ConfirmDialog
      visible={visible}
      title={content.title}
      body={content.body}
      cancelLabel={content.canAdd ? 'Never mind' : 'OK'}
      confirmLabel={content.canAdd ? content.addLabel : undefined}
      onCancel={onClose}
      onConfirm={onAddMicrochip}
    />
  );
}

const styles = StyleSheet.create({
  lockNote: {
    marginTop: 14,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 3,
  },
  lockNoteTitle: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  lockNoteText: {
    color: COLORS.ink,
    fontSize: 13,
    lineHeight: 18,
  },
  lockButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
  },
  lockButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.8,
  },
});
