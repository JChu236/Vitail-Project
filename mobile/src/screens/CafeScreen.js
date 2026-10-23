import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import CafeImage from '../components/CafeImage';
import { LockNote, VerificationPrompt } from '../components/RewardLock';
import { useRewards } from '../context/RewardContext';
import { useDogProfile } from '../context/DogProfileContext';
import useCafes from '../hooks/useCafes';
import useCurrentFix, { locationHelp } from '../hooks/useCurrentFix';
import { rewardsUnlocked } from '../services/microchip';
import { directionsUrl, openStatus, venueIcon, walkingTime, weekHours } from '../services/cafes';
import { CLAIM_RADIUS_M, cafeProximity, formatDistance } from '../services/rewardDistance';
import { COLORS } from '../theme/colors';
import { openLink } from '../services/links';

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
  const { top } = useSafeAreaInsets();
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

  const back = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main', { screen: 'Rewards' }));

  if (!cafe) {
    return (
      <View style={[styles.screen, styles.missing, { paddingTop: top + 20 }]}>
        <Text style={styles.missingTitle}>Venue not found</Text>
        <Text style={styles.missingText}>This venue may no longer be a Vitail partner.</Text>
        <Pressable onPress={back} style={({ pressed }) => [styles.directions, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={styles.directionsText}>Back to venues</Text>
        </Pressable>
      </View>
    );
  }

  const proximity = location.fix ? cafeProximity(cafe, location.fix) : null;
  const status = openStatus(cafe.hours);
  const hours = weekHours(cafe.hours);

  async function claim(reward) {
    setNotice(null);
    if (!unlocked) { setLockPrompt(true); return; }
    const fix = await location.locate();
    const here = fix ? cafeProximity(cafe, fix) : null;
    if (!here?.near) {
      setNotice({
        rewardId: reward.id,
        text: here?.imprecise ? 'Your location isn’t precise enough yet to confirm you’re at the venue. Try again in a moment.'
          : here ? `You're ${formatDistance(here.meters)} from ${cafe.name}. You can claim this once you're there.`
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
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View>
          <CafeImage uri={cafe.imageUrl} icon={venueIcon(cafe)} style={[styles.hero, { height: 230 + top }]} iconSize={46} label="Venue photo" />
          <Pressable
            onPress={back}
            style={({ pressed }) => [styles.backButton, { top: top + 10 }, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Back to venues"
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
          </Pressable>
        </View>

        <View style={styles.body}>
          <View style={styles.infoCard}>
            <Text style={styles.name} accessibilityRole="header">{cafe.name}</Text>
            <View style={styles.pills}>
              <View style={[styles.pill, status.open ? styles.openPill : styles.closedPill]}>
                <Text style={[styles.pillText, status.open ? styles.openText : styles.closedText]}>{status.label}</Text>
              </View>
              {proximity?.near ? (
                <View style={[styles.pill, styles.herePill]}><Text style={[styles.pillText, styles.hereText]}>You're here</Text></View>
              ) : null}
            </View>
            {cafe.description ? <Text style={styles.description}>{cafe.description}</Text> : null}

            {cafe.address ? <InfoRow icon="location-outline" text={cafe.address} /> : null}
            <InfoRow
              icon="walk-outline"
              text={proximity ? `${formatDistance(proximity.meters)} away · ${walkingTime(proximity.meters)}`
                : location.status === 'locating' ? 'Finding your distance…' : 'Distance unknown: location is off'}
            />
            {cafe.phone ? <InfoRow icon="call-outline" text={cafe.phone} /> : null}
            <InfoRow icon="time-outline" text="Opening hours" />
            {hours.length ? (
              <View style={styles.hours}>
                {hours.map((h) => (
                  <View key={h.day} style={styles.hoursRow}>
                    <Text style={[styles.hoursDay, h.today && styles.hoursToday]}>{h.day}</Text>
                    <Text style={[styles.hoursText, h.today && styles.hoursToday]}>{h.text}</Text>
                  </View>
                ))}
              </View>
            ) : <Text style={[styles.hoursText, styles.hours]}>Not listed yet</Text>}

            <Pressable
              onPress={() => openLink(directionsUrl(cafe))}
              style={({ pressed }) => [styles.directions, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Ionicons name="navigate-outline" size={18} color={COLORS.white} />
              <Text style={styles.directionsText}>Get directions</Text>
            </Pressable>
          </View>

          <View style={styles.balanceCard} accessibilityLiveRegion="polite">
            <Text style={styles.balanceLabel}>YOUR BALANCE</Text>
            <View style={styles.balanceRight}>
              <Text style={styles.balanceValue}>{ready ? `${balance.toLocaleString()} pts` : '…'}</Text>
              {ready && heldPoints ? <Text style={styles.heldText}>{heldPoints} on hold · {available.toLocaleString()} free</Text> : null}
            </View>
          </View>

          {!unlocked ? (
            <LockNote
              microchip={microchip}
              onAddMicrochip={() => navigation.navigate('DogProfile', { editMicrochip: true })}
              onExplain={() => setLockPrompt(true)}
            />
          ) : null}

          <Text style={styles.sectionTitle}>Rewards</Text>
          <Text style={styles.sectionHint}>Claim at the venue (within {CLAIM_RADIUS_M} m), then show the claim code to staff.</Text>

          {cafe.rewards.length ? cafe.rewards.map((reward) => {
            const affordable = canAfford(reward.points);
            // Locked rewards can still be pressed, to explain how to unlock them.
            const disabled = unlocked && !affordable;
            return (
              <View key={reward.id} style={styles.rewardCard}>
                <View style={styles.rewardRow}>
                  <CafeImage uri={reward.imageUrl} icon={rewardIcon(reward.name)} style={styles.rewardImage} iconSize={26} />
                  <View style={styles.rewardCopy}>
                    <Text style={styles.rewardName}>{reward.name}</Text>
                    {reward.description ? <Text style={styles.rewardDescription} numberOfLines={2}>{reward.description}</Text> : null}
                    <Text style={styles.rewardPoints}>{reward.points} pts</Text>
                    {ready && !affordable ? <Text style={styles.needMore}>Need {reward.points - available} more pts</Text> : null}
                  </View>
                  <Pressable
                    onPress={() => claim(reward)}
                    disabled={disabled}
                    style={({ pressed }) => [styles.claimButton, disabled && styles.claimDisabled, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Claim ${reward.name}, ${reward.points} points`}
                    accessibilityState={{ disabled }}
                  >
                    {!unlocked ? <Ionicons name="lock-closed" size={13} color={COLORS.white} /> : null}
                    <Text style={styles.claimText}>Claim</Text>
                  </Pressable>
                </View>
                {notice?.rewardId === reward.id ? <Text style={styles.notice} accessibilityLiveRegion="polite">{notice.text}</Text> : null}
              </View>
            );
          }) : <Text style={styles.sectionHint}>No rewards listed at this venue yet.</Text>}
        </View>
      </ScrollView>

      <VerificationPrompt
        visible={lockPrompt}
        microchip={microchip}
        onClose={() => setLockPrompt(false)}
        onAddMicrochip={() => { setLockPrompt(false); navigation.navigate('DogProfile', { editMicrochip: true }); }}
      />

      <Modal visible={!!confirming} transparent animationType="fade" onRequestClose={() => !submitting && setConfirming(null)}>
        <View style={styles.backdrop}>
          {confirming ? (
            <View style={styles.confirmCard} accessibilityRole="alert">
              <Text style={styles.confirmTitle}>Claim {confirming.name}?</Text>
              <Text style={styles.confirmBody}>
                You'll get a claim code to show the staff at {cafe.name}. The {confirming.points} pts are held until you swipe to collect it, and come back if you cancel.
                You have {available.toLocaleString()} pts free.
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
                  style={({ pressed }) => [styles.confirmButton, styles.okButton, (submitting || pressed) && styles.pressed]}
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

function InfoRow({ icon, text }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={COLORS.primary} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.parchment },
  scroll: { paddingBottom: 36 },
  hero: { width: '100%' },
  backButton: {
    position: 'absolute', left: 16, width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(255, 252, 247, 0.92)', alignItems: 'center', justifyContent: 'center',
    shadowColor: COLORS.ink, shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  body: { paddingHorizontal: 20, marginTop: -26 },
  infoCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 20, gap: 4 },
  name: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 12, fontWeight: '800' },
  openPill: { backgroundColor: COLORS.successSoft },
  openText: { color: COLORS.successText },
  closedPill: { backgroundColor: COLORS.sand },
  closedText: { color: COLORS.muted },
  herePill: { backgroundColor: COLORS.secondarySoft },
  hereText: { color: COLORS.secondary },
  description: { color: COLORS.muted, fontSize: 14, lineHeight: 20, marginTop: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  infoText: { flex: 1, color: COLORS.ink, fontSize: 14, lineHeight: 19 },
  hours: { marginTop: 6, marginLeft: 28, gap: 3 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between' },
  hoursDay: { color: COLORS.muted, fontSize: 13 },
  hoursText: { color: COLORS.muted, fontSize: 13 },
  hoursToday: { color: COLORS.ink, fontWeight: '800' },
  directions: {
    marginTop: 16, minHeight: 46, borderRadius: 16, backgroundColor: COLORS.secondary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18,
  },
  directionsText: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
  balanceCard: {
    marginTop: 14, backgroundColor: COLORS.primary, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  balanceLabel: { color: COLORS.primarySoft, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  balanceValue: { color: COLORS.white, fontSize: 22, fontWeight: '800' },
  balanceRight: { alignItems: 'flex-end' },
  heldText: { color: COLORS.primarySoft, fontSize: 12, fontWeight: '700', marginTop: 2 },
  sectionTitle: { marginTop: 26, fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sectionHint: { marginTop: 4, marginBottom: 12, color: COLORS.muted, fontSize: 13, lineHeight: 18 },
  rewardCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 12, marginBottom: 12 },
  rewardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rewardImage: { width: 72, height: 72, borderRadius: 14 },
  rewardCopy: { flex: 1 },
  rewardName: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  rewardDescription: { color: COLORS.muted, fontSize: 13, lineHeight: 17, marginTop: 2 },
  rewardPoints: { color: COLORS.primary, fontSize: 14, fontWeight: '800', marginTop: 4 },
  needMore: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginTop: 2 },
  claimButton: {
    minHeight: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: COLORS.primary,
    flexDirection: 'row', alignItems: 'center', gap: 5,
  },
  claimDisabled: { backgroundColor: COLORS.disabled },
  claimText: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  notice: { color: COLORS.primary, fontSize: 13, lineHeight: 18, fontWeight: '600', marginTop: 10 },
  pressed: { opacity: 0.8 },
  missing: { paddingHorizontal: 24, gap: 8 },
  missingTitle: { color: COLORS.ink, fontSize: 24, fontWeight: '800' },
  missingText: { color: COLORS.muted, fontSize: 15 },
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
