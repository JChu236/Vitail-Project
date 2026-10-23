import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SwipeToConfirm from '../SwipeToConfirm';
import { COLORS } from '../../theme/colors';

const formatDate = (isoDate) =>
  new Date(isoDate).toLocaleDateString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

// One reward claim, to show venue staff: its claim ID, then swipe to collect
// (or cancel, which releases the points on hold). Shown by RewardsScreen.
//  backButton      the screen's back link, shown at the top
//  onCollect       swiped: mark it collected
//  onCancel        cancel confirmed: release the held points
//  onOpenHistory   "Back to History"
//  onClaimAnother  "Claim another reward" (back to the venue list)
export default function ClaimView({ claim, backButton, onCollect, onCancel, onOpenHistory, onClaimAnother }) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const collected = claim.status === 'collected';
  const cancelled = claim.status === 'cancelled';
  const onHold = claim.status === 'ready' && claim.held === true;

  function cancel() {
    setConfirmCancel(false);
    onCancel();
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {backButton}
        <View style={[styles.statusBanner, collected && styles.collectedBanner, cancelled && styles.cancelledBanner]}>
          <Text style={styles.statusIcon}>{collected ? '✓' : cancelled ? '✕' : '○'}</Text>
          <Text style={styles.statusText}>
            {collected ? 'Collected' : cancelled ? 'Cancelled' : 'Ready to collect'}
          </Text>
        </View>

        <View style={styles.orderCard}>
          <Text style={styles.orderTitle}>Reward to be collected</Text>

          <View style={styles.quantityCircle}>
            <Text style={styles.quantityText}>1x</Text>
          </View>

          <Text style={styles.rewardNameLarge}>{claim.rewardName}</Text>
          <Text style={styles.cafeNameLarge}>{claim.cafeName}</Text>

          <Text style={styles.fieldLabel}>CLAIM ID</Text>
          <View style={styles.claimIdBox}>
            <Text style={styles.claimId}>{claim.claimId}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View>
              <Text style={styles.fieldLabel}>CLAIMED</Text>
              <Text style={styles.infoValue}>{formatDate(claim.createdAt)}</Text>
            </View>
            <View style={styles.rightInfo}>
              <Text style={styles.fieldLabel}>{onHold ? 'ON HOLD' : cancelled ? 'RELEASED' : 'POINTS'}</Text>
              <Text style={styles.infoValue}>{claim.points} pts</Text>
            </View>
          </View>
        </View>

        {cancelled ? (
          <View style={styles.cancelledCard}>
            <Text style={styles.successTitle}>Claim cancelled</Text>
            <Text style={styles.successText}>The {claim.points} pts on hold are back in your balance.</Text>
          </View>
        ) : !collected ? (
          <>
            <Text style={styles.instruction}>
              Show this claim ID to the venue staff, then swipe when you receive it.
              {onHold ? ` The ${claim.points} pts are on hold and only come off your balance when you swipe.` : ''}
            </Text>

            <SwipeToConfirm onComplete={onCollect} />

            {/* Not wanting it after all: release the held points. */}
            {onHold ? (
              <Pressable
                onPress={() => setConfirmCancel(true)}
                style={({ pressed }) => [styles.cancelLink, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.cancelLinkText}>Cancel claim</Text>
              </Pressable>
            ) : null}
          </>
        ) : (
          <View style={styles.successCard}>
            <Text style={styles.successIcon}>✓</Text>
            <Text style={styles.successTitle}>Reward collected</Text>
            <Text style={styles.successText}>Claim {claim.claimId} has been saved to your Points History.</Text>
          </View>
        )}

        <Pressable
          style={({ pressed }) => [styles.historyButton, pressed && styles.historyButtonPressed]}
          onPress={onOpenHistory}
          accessibilityRole="button"
        >
          <Text style={styles.historyButtonText}>Back to History</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={onClaimAnother} accessibilityRole="button">
          <Text style={styles.secondaryButtonText}>Claim another reward</Text>
        </Pressable>
      </ScrollView>
      <Modal visible={confirmCancel} transparent animationType="fade" onRequestClose={() => setConfirmCancel(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard} accessibilityRole="alert">
            <Text style={styles.modalTitle}>Cancel this claim?</Text>
            <Text style={styles.modalBody}>
              {claim.rewardName} at {claim.cafeName}. The {claim.points} pts on hold go back to your balance, and the
              claim ID stops working.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setConfirmCancel(false)}
                style={({ pressed }) => [styles.modalButton, styles.modalKeep, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.modalKeepText}>Keep it</Text>
              </Pressable>
              <Pressable
                onPress={cancel}
                style={({ pressed }) => [styles.modalButton, styles.modalCancel, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelText}>Cancel claim</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.parchment,
  },
  content: {
    padding: 20,
    paddingBottom: 36,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.parchment,
  },
  pressed: {
    opacity: 0.8,
  },
  cancelledBanner: {
    backgroundColor: COLORS.muted,
  },
  cancelledCard: {
    marginTop: 18,
    backgroundColor: COLORS.sand,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
  },
  cancelLink: {
    marginTop: 14,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLinkText: {
    color: COLORS.muted,
    fontSize: 15,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 50, 56, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 20,
    gap: 10,
  },
  modalTitle: {
    color: COLORS.ink,
    fontSize: 19,
    fontWeight: '800',
  },
  modalBody: {
    color: COLORS.ink,
    fontSize: 14,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  modalButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalKeep: {
    backgroundColor: COLORS.sand,
  },
  modalKeepText: {
    color: COLORS.muted,
    fontSize: 15,
    fontWeight: '800',
  },
  modalCancel: {
    backgroundColor: COLORS.primary,
  },
  modalCancelText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  statusBanner: {
    marginTop: 8,
    minHeight: 58,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  collectedBanner: {
    backgroundColor: COLORS.successText,
  },
  statusIcon: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: '800',
  },
  statusText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '800',
  },
  orderCard: {
    marginTop: 12,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
  },
  orderTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.ink,
    textAlign: 'center',
  },
  quantityCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  quantityText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '800',
  },
  rewardNameLarge: {
    marginTop: 18,
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.ink,
    textAlign: 'center',
  },
  cafeNameLarge: {
    marginTop: 5,
    fontSize: 17,
    color: COLORS.muted,
    textAlign: 'center',
  },
  fieldLabel: {
    marginTop: 20,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: COLORS.muted,
  },
  claimIdBox: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  claimId: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  divider: {
    alignSelf: 'stretch',
    height: 1,
    backgroundColor: COLORS.track,
    marginTop: 22,
  },
  infoRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rightInfo: {
    alignItems: 'flex-end',
  },
  infoValue: {
    marginTop: 5,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
  },
  instruction: {
    marginTop: 18,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.muted,
    textAlign: 'center',
  },
  successCard: {
    marginTop: 18,
    backgroundColor: COLORS.successSoft,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
  },
  successIcon: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.successText,
  },
  successTitle: {
    marginTop: 6,
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.ink,
  },
  successText: {
    marginTop: 6,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  historyButton: {
    marginTop: 14,
    minHeight: 52,
    borderRadius: 18,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyButtonPressed: {
    opacity: 0.85,
  },
  historyButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryButton: {
    marginTop: 14,
    minHeight: 52,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '800',
  },
});
