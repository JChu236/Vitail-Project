import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import {
  DirectionsButton,
  InfoRow,
  OpeningHours,
  PlaceHero,
  PlaceNotFound,
  StatusPills,
  placeStyles,
} from '../components/PlaceDetails';
import PlacePhoto from '../components/PlacePhoto';
import { LockNote, VerificationPrompt } from '../components/RewardLock';
import { useRewards } from '../context/RewardContext';
import { useDogProfile } from '../context/DogProfileContext';
import useCafes from '../hooks/useCafes';
import useCurrentFix, { locationHelp } from '../hooks/useCurrentFix';
import { rewardsUnlocked } from '../services/microchip';
import { directionsUrl, openStatus, venueIcon, walkingTime, weekHours } from '../services/cafes';
import { CLAIM_RADIUS_M, cafeProximity, formatDistance } from '../services/rewardDistance';
import { COLORS } from '../theme/colors';

// One partner cafe: photo, details (address, distance, hours, directions) and
// its rewards. Claiming needs a confirmed microchip and being at the cafe; the
// claim then opens on the Rewards screen to show staff and swipe to collect.

// A fitting icon for a reward without a photo.
function rewardIcon(name) {
  if (/dog|pup|treat|biscuit|bowl|water/i.test(name)) return 'paw-outline';
  if (/tea|chai/i.test(name)) return 'leaf-outline';
  if (/coffee|latte|espresso|cappuccino|flat white|long black|chocolate|mocha/i.test(name)) return 'cafe-outline';
  return 'restaurant-outline';
}

export default function CafeScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { cafes } = useCafes();
  const cafe = cafes.find((c) => c.id === route.params?.cafeId) || null;
  // Points on hold (claimed, not yet collected) can't be spent again, so what can
  // be claimed comes out of the free points.
  const { ready, balance, heldPoints, available, canAfford, createClaim } = useRewards();
  const { microchip } = useDogProfile();
  const unlocked = rewardsUnlocked(microchip);
  const location = useCurrentFix();

  const [lockPrompt, setLockPrompt] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  // A message under one reward, e.g. "You're 450 m from Cafe1…".
  const [notice, setNotice] = useState(null);

  const back = () =>
    navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main', { screen: 'Rewards' });

  if (!cafe) {
    return (
      <PlaceNotFound
        title="Venue not found"
        text="This venue may no longer be a Vitail partner."
        backLabel="Back to venues"
        onBack={back}
      />
    );
  }

  const proximity = location.fix ? cafeProximity(cafe, location.fix) : null;
  const status = openStatus(cafe.hours);
  const hours = weekHours(cafe.hours);

  async function claim(reward) {
    setNotice(null);
    if (!unlocked) {
      setLockPrompt(true);
      return;
    }
    const fix = await location.locate();
    const here = fix ? cafeProximity(cafe, fix) : null;
    if (!here?.near) {
      setNotice({
        rewardId: reward.id,
        text: here?.imprecise
          ? 'Your location isn’t precise enough yet to confirm you’re at the venue. Try again in a moment.'
          : here
            ? `You're ${formatDistance(here.meters)} from ${cafe.name}. You can claim this once you're there.`
            : `We couldn't confirm you're at ${cafe.name}. ${locationHelp(location.status)}`,
      });
      return;
    }
    setConfirmError('');
    setConfirming(reward);
  }

  async function confirmClaim() {
    if (!confirming || submitting) return;
    setSubmitting(true);
    setConfirmError('');
    try {
      const created = await createClaim({ cafe, reward: confirming });
      setConfirming(null);
      navigation.navigate('Main', {
        screen: 'Rewards',
        params: { claimId: created.claimId, openedAt: Date.now(), from: 'cafe', backTo: route.params?.from },
      });
    } catch (e) {
      setConfirmError(e.message || 'Unable to claim this reward.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={placeStyles.screen}>
      <ScrollView contentContainerStyle={placeStyles.scroll} showsVerticalScrollIndicator={false}>
        <PlaceHero
          imageUrl={cafe.imageUrl}
          icon={venueIcon(cafe)}
          photoLabel="Venue photo"
          backLabel="Back to venues"
          onBack={back}
        />

        <View style={placeStyles.body}>
          <View style={placeStyles.infoCard}>
            <Text style={placeStyles.name} accessibilityRole="header">
              {cafe.name}
            </Text>
            <StatusPills status={status} here={proximity?.near} />
            {cafe.description ? <Text style={placeStyles.description}>{cafe.description}</Text> : null}

            {cafe.address ? <InfoRow icon="location-outline" text={cafe.address} /> : null}
            <InfoRow
              icon="walk-outline"
              text={
                proximity
                  ? `${formatDistance(proximity.meters)} away · ${walkingTime(proximity.meters)}`
                  : location.status === 'locating'
                    ? 'Finding your distance…'
                    : 'Distance unknown: location is off'
              }
            />
            {cafe.phone ? <InfoRow icon="call-outline" text={cafe.phone} /> : null}
            <InfoRow icon="time-outline" text="Opening hours" />
            <OpeningHours hours={hours} />

            <DirectionsButton url={directionsUrl(cafe)} />
          </View>

          <View style={styles.balanceCard} accessibilityLiveRegion="polite">
            <Text style={styles.balanceLabel}>YOUR BALANCE</Text>
            <View style={styles.balanceRight}>
              <Text style={styles.balanceValue}>{ready ? `${balance.toLocaleString()} pts` : '…'}</Text>
              {ready && heldPoints ? (
                <Text style={styles.heldText}>
                  {heldPoints} on hold · {available.toLocaleString()} free
                </Text>
              ) : null}
            </View>
          </View>

          {!unlocked ? (
            <LockNote
              microchip={microchip}
              onAddMicrochip={() => navigation.navigate('DogProfile', { editMicrochip: true })}
              onExplain={() => setLockPrompt(true)}
            />
          ) : null}

          <Text style={placeStyles.sectionTitle}>Rewards</Text>
          <Text style={placeStyles.sectionHint}>
            Claim at the venue (within {CLAIM_RADIUS_M} m), then show the claim code to staff.
          </Text>

          {cafe.rewards.length ? (
            cafe.rewards.map((reward) => {
              const affordable = canAfford(reward.points);
              // Locked rewards can still be pressed, to explain how to unlock them.
              const disabled = unlocked && !affordable;
              return (
                <View key={reward.id} style={styles.rewardCard}>
                  <View style={styles.rewardRow}>
                    <PlacePhoto
                      uri={reward.imageUrl}
                      icon={rewardIcon(reward.name)}
                      style={styles.rewardImage}
                      iconSize={26}
                    />
                    <View style={styles.rewardCopy}>
                      <Text style={styles.rewardName}>{reward.name}</Text>
                      {reward.description ? (
                        <Text style={styles.rewardDescription} numberOfLines={2}>
                          {reward.description}
                        </Text>
                      ) : null}
                      <Text style={styles.rewardPoints}>{reward.points} pts</Text>
                      {ready && !affordable ? (
                        <Text style={styles.needMore}>Need {reward.points - available} more pts</Text>
                      ) : null}
                    </View>
                    <Pressable
                      onPress={() => claim(reward)}
                      disabled={disabled}
                      style={({ pressed }) => [
                        styles.claimButton,
                        disabled && styles.claimDisabled,
                        pressed && styles.pressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Claim ${reward.name}, ${reward.points} points`}
                      accessibilityState={{ disabled }}
                    >
                      {!unlocked ? <Ionicons name="lock-closed" size={13} color={COLORS.white} /> : null}
                      <Text style={styles.claimText}>Claim</Text>
                    </Pressable>
                  </View>
                  {notice?.rewardId === reward.id ? (
                    <Text style={styles.notice} accessibilityLiveRegion="polite">
                      {notice.text}
                    </Text>
                  ) : null}
                </View>
              );
            })
          ) : (
            <Text style={placeStyles.sectionHint}>No rewards listed at this venue yet.</Text>
          )}
        </View>
      </ScrollView>

      <VerificationPrompt
        visible={lockPrompt}
        microchip={microchip}
        onClose={() => setLockPrompt(false)}
        onAddMicrochip={() => {
          setLockPrompt(false);
          navigation.navigate('DogProfile', { editMicrochip: true });
        }}
      />

      <Modal
        visible={!!confirming}
        transparent
        animationType="fade"
        onRequestClose={() => !submitting && setConfirming(null)}
      >
        <View style={styles.backdrop}>
          {confirming ? (
            <View style={styles.confirmCard} accessibilityRole="alert">
              <Text style={styles.confirmTitle}>Claim {confirming.name}?</Text>
              <Text style={styles.confirmBody}>
                You'll get a claim code to show the staff at {cafe.name}. The {confirming.points} pts are held until you
                swipe to collect it, and come back if you cancel. You have {available.toLocaleString()} pts free.
              </Text>
              {confirmError ? <Text style={styles.confirmError}>{confirmError}</Text> : null}
              <View style={styles.confirmActions}>
                <Pressable
                  onPress={() => setConfirming(null)}
                  disabled={submitting}
                  style={({ pressed }) => [styles.confirmButton, styles.cancelButton, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={confirmClaim}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.confirmButton,
                    styles.okButton,
                    (submitting || pressed) && styles.pressed,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.okText}>{submitting ? 'Claiming…' : 'Claim'}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  balanceCard: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabel: { color: COLORS.primarySoft, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  balanceValue: { color: COLORS.white, fontSize: 22, fontWeight: '800' },
  balanceRight: { alignItems: 'flex-end' },
  heldText: { color: COLORS.primarySoft, fontSize: 12, fontWeight: '700', marginTop: 2 },
  rewardCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 12, marginBottom: 12 },
  rewardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rewardImage: { width: 72, height: 72, borderRadius: 14 },
  rewardCopy: { flex: 1 },
  rewardName: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  rewardDescription: { color: COLORS.muted, fontSize: 13, lineHeight: 17, marginTop: 2 },
  rewardPoints: { color: COLORS.primary, fontSize: 14, fontWeight: '800', marginTop: 4 },
  needMore: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginTop: 2 },
  claimButton: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  claimDisabled: { backgroundColor: COLORS.disabled },
  claimText: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  notice: { color: COLORS.primary, fontSize: 13, lineHeight: 18, fontWeight: '600', marginTop: 10 },
  pressed: { opacity: 0.8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(38, 50, 56, 0.45)', justifyContent: 'center', padding: 24 },
  confirmCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 20, gap: 10 },
  confirmTitle: { color: COLORS.ink, fontSize: 19, fontWeight: '800' },
  confirmBody: { color: COLORS.ink, fontSize: 14, lineHeight: 20 },
  confirmError: { color: COLORS.danger, fontSize: 14, fontWeight: '600' },
  confirmActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  confirmButton: { flex: 1, minHeight: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cancelButton: { backgroundColor: COLORS.sand },
  cancelText: { color: COLORS.muted, fontSize: 15, fontWeight: '800' },
  okButton: { backgroundColor: COLORS.primary },
  okText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
});
