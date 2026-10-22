import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRewards } from '../context/RewardContext';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DogAvatarButton from '../components/DogAvatarButton';
import SwipeToConfirm from '../components/SwipeToConfirm';
import { useDogProfile } from '../context/DogProfileContext';
import { useAuth } from '../context/AuthContext';
import { formatMicrochip, rewardsUnlocked } from '../services/microchip';
import { getCurrentLocation } from '../services/currentLocation';
import { CLAIM_RADIUS_M, cafeProximity, formatDistance } from '../services/rewardDistance';

// Placeholder cafes near the University of Melbourne until the real partner cafes
// are added. Rewards can only be claimed within CLAIM_RADIUS_M of the cafe's
// location. Prices must match rewardPrice() in firebase/firestore.rules.
const CAFES = [
  {
    id: 'paws-and-brew',
    name: 'Cafe1',
    latitude: -37.7983,
    longitude: 144.9610,
    rewards: [
      { id: 'coffee', name: 'Regular Coffee', points: 300 },
      { id: 'dog-treat', name: 'Dog Treat', points: 180 },
    ],
  },
  {
    id: 'green-leaf',
    name: 'Cafe2',
    latitude: -37.8001,
    longitude: 144.9668,
    rewards: [
      { id: 'green-tea', name: 'Green Tea', points: 250 },
      { id: 'snack', name: 'Snack', points: 200 },
    ],
  },
  {
    id: 'corner-cafe',
    name: 'Cafe3',
    latitude: -37.8045,
    longitude: 144.9631,
    rewards: [
      { id: 'latte', name: 'Latte', points: 350 },
      { id: 'cookie', name: 'Cookie', points: 150 },
    ],
  },
];

function locationHelp(status) {
  if (status === 'denied') return 'Allow location access for Vitail so we can confirm you’re at the cafe.';
  if (status === 'off') return 'Turn on location services so we can confirm you’re at the cafe.';
  return 'We couldn’t find your location. Check location is on and try again.';
}

const formatDate = (isoDate) =>
  new Date(isoDate).toLocaleDateString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });


export default function RewardClaimScreen() {
  const { ready, error, claims, createClaim, markCollected, balance, canAfford } = useRewards();
  const route = useRoute();
  const navigation = useNavigation();

  const [selectedCafe, setSelectedCafe] = useState(null);
  const [selectedReward, setSelectedReward] = useState(null);
  const [activeClaim, setActiveClaim] = useState(null);
  const [claimError, setClaimError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // The last "open this claim" request handled, so tapping the same claim again
  // in History reopens it, but later claim updates don't pull it back open.
  const handledOpen = useRef(null);
  // Where the user is, to check they're at the cafe before claiming.
  const [location, setLocation] = useState({ status: 'locating', fix: null });
  // Rewards unlock once the dog's microchip is confirmed by the team.
  const { microchip } = useDogProfile();
  const { user } = useAuth();
  // Guests can't be verified (there's no account to check), so they're always locked.
  const unlocked = !!user && rewardsUnlocked(microchip);
  const [lockPrompt, setLockPrompt] = useState(false);

  const locate = useCallback(async () => {
    try {
      const fix = await getCurrentLocation();
      setLocation({ status: 'ok', fix });
      return fix;
    } catch (e) {
      setLocation((previous) => ({ status: e.code || 'unavailable', fix: previous.fix }));
      return null;
    }
  }, []);

  // Refresh the location while this screen is open.
  useFocusEffect(useCallback(() => {
    locate();
    const timer = setInterval(locate, 20000);
    return () => clearInterval(timer);
  }, [locate]));

  // Back goes to wherever the user came from.
  const origin = route.params?.claimId ? 'Points History'
    : { walk: 'Map', history: 'Points History', balance: 'Home' }[route.params?.from] || 'Home';
  const originLabel = { Map: 'Map', 'Points History': 'History', Home: 'Home' }[origin];
  function goBack() {
    setActiveClaim(null);
    setSelectedCafe(null);
    setSelectedReward(null);
    setClaimError('');
    navigation.navigate(origin);
  }
  const backButton = (
    <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={`Back to ${originLabel}`} hitSlop={8} style={styles.backButton}>
      <Text style={styles.backText}>‹ {originLabel}</Text>
    </Pressable>
  );

  const proximity = (cafe) => (location.fix ? cafeProximity(cafe, location.fix) : null);
  const cafes = CAFES.map((cafe) => ({ ...cafe, proximity: proximity(cafe) }))
    .sort((a, b) => (a.proximity?.meters ?? Infinity) - (b.proximity?.meters ?? Infinity));
  const selectedProximity = selectedCafe ? proximity(selectedCafe) : null;
  const atSelectedCafe = !!selectedProximity?.near;

  // History can open this screen with a claimId. Rehydrate the exact claim
  // so the user returns to the same swipe-to-collect UI rather than creating
  // a new claim.
  useEffect(() => {
    const claimId = route.params?.claimId;
    const request = `${claimId}|${route.params?.openedAt}`;
    if (!claimId || !ready || handledOpen.current === request) return;

    const claim = claims.find((item) => item.claimId === claimId);
    if (claim) {
      handledOpen.current = request;
      setActiveClaim(claim);
      setSelectedCafe(null);
      setSelectedReward(null);
      setClaimError('');
    }
  }, [route.params?.claimId, route.params?.openedAt, claims, ready]);

  function chooseCafe(cafe) {
    setSelectedCafe(cafe);
    setSelectedReward(null);
    setClaimError('');
  }

  async function confirmReward() {
    if (!selectedCafe || !selectedReward || submitting) return;
    if (!unlocked) {
      setLockPrompt(true);
      return;
    }

    setSubmitting(true);
    setClaimError('');
    try {
      const fix = await locate();
      const here = fix ? cafeProximity(selectedCafe, fix) : null;
      if (!here?.near) {
        setClaimError(here
          ? `You're ${formatDistance(here.meters)} from ${selectedCafe.name}. You can claim this once you're there.`
          : `We couldn't confirm you're at ${selectedCafe.name}. ${locationHelp(location.status)}`);
        return;
      }
      const claim = await createClaim({
        cafe: selectedCafe,
        reward: selectedReward,
      });
      setActiveClaim(claim);
    } catch (e) {
      setClaimError(e.message || 'Unable to create reward claim.');
    } finally {
      setSubmitting(false);
    }
  }

  function collectReward() {
    if (!activeClaim) return;

    markCollected(activeClaim.claimId);
    setActiveClaim((previous) =>
      previous
        ? {
            ...previous,
            status: 'collected',
            collectedAt: new Date().toISOString(),
          }
        : previous
    );
  }

  if (activeClaim) {
    const collected = activeClaim.status === 'collected';

    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {backButton}
        <View style={[styles.statusBanner, collected && styles.collectedBanner]}>
          <Text style={styles.statusIcon}>{collected ? '✓' : '○'}</Text>
          <Text style={styles.statusText}>
            {collected ? 'Collected' : 'Ready to collect'}
          </Text>
        </View>

        <View style={styles.orderCard}>
          <Text style={styles.orderTitle}>Reward to be collected</Text>

          <View style={styles.quantityCircle}>
            <Text style={styles.quantityText}>1x</Text>
          </View>

          <Text style={styles.rewardNameLarge}>{activeClaim.rewardName}</Text>
          <Text style={styles.cafeNameLarge}>{activeClaim.cafeName}</Text>

          <Text style={styles.fieldLabel}>CLAIM ID</Text>
          <View style={styles.claimIdBox}>
            <Text style={styles.claimId}>{activeClaim.claimId}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View>
              <Text style={styles.fieldLabel}>CLAIMED</Text>
              <Text style={styles.infoValue}>{formatDate(activeClaim.createdAt)}</Text>
            </View>
            <View style={styles.rightInfo}>
              <Text style={styles.fieldLabel}>POINTS</Text>
              <Text style={styles.infoValue}>{activeClaim.points} pts</Text>
            </View>
          </View>
        </View>

        {!collected ? (
          <>
            <Text style={styles.instruction}>
              Show this claim ID to the cafe staff, then mark the reward as
              collected when you receive it.
            </Text>

            <SwipeToConfirm onComplete={collectReward} />
          </>
        ) : (
          <View style={styles.successCard}>
            <Text style={styles.successIcon}>✓</Text>
            <Text style={styles.successTitle}>Reward collected</Text>
            <Text style={styles.successText}>
              Claim {activeClaim.claimId} has been saved to your Points History.
            </Text>
          </View>
        )}

        <Pressable
          style={({ pressed }) => [styles.historyButton, pressed && styles.historyButtonPressed]}
          onPress={() => {
            // Leave the claim view so the next visit starts from the cafe list.
            setActiveClaim(null);
            setSelectedCafe(null);
            setSelectedReward(null);
            navigation.navigate('Points History');
          }}
          accessibilityRole="button"
        >
          <Text style={styles.historyButtonText}>Back to History</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => {
            setActiveClaim(null);
            setSelectedCafe(null);
            setSelectedReward(null);
          }}
        >
          <Text style={styles.secondaryButtonText}>Claim another reward</Text>
        </Pressable>
      </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {backButton}
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          {/* "Walk Complete" only straight after ending a walk; otherwise it's a normal visit. */}
          <Text style={styles.title}>{route.params?.from === 'walk' ? 'Walk Complete' : 'Claim a Reward'}</Text>
          <Text style={styles.subtitle}>Choose a cafe</Text>
        </View>
        <DogAvatarButton />
      </View>

      <View style={styles.balanceCard} accessibilityLiveRegion="polite">
        <Text style={styles.balanceLabel}>YOUR BALANCE</Text>
        <Text style={styles.balanceValue}>{ready ? `${balance.toLocaleString()} pts` : '…'}</Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {claimError ? <Text style={styles.error}>{claimError}</Text> : null}

      {!unlocked ? (
        <View style={styles.lockNote}>
          <Text style={styles.lockNoteTitle}>Rewards locked</Text>
          <Text style={styles.lockNoteText}>
            {!user
              ? 'Rewards need an account with a confirmed microchip ID for your dog.'
              : microchip.status === 'pending'
                ? "Your dog's microchip ID is pending. Rewards unlock once it's confirmed."
                : "Rewards unlock once your dog's microchip ID is confirmed."}
          </Text>
          {/* A clear next step: add the microchip, or see where things are up to. */}
          <Pressable
            onPress={() => (user && (microchip.status === 'none' || microchip.status === 'rejected')
              ? navigation.navigate('DogProfile', { editMicrochip: true })
              : setLockPrompt(true))}
            style={({ pressed }) => [styles.lockButton, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.lockButtonText}>
              {!user ? 'How to unlock ›'
                : microchip.status === 'pending' ? 'Check status ›'
                  : microchip.status === 'rejected' ? 'Update microchip ›' : 'Add microchip ›'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.locationNote, location.status === 'ok' && styles.locationNoteOk]} accessibilityLiveRegion="polite">
        <Text style={styles.locationNoteText}>
          {location.status === 'ok' || location.fix
            ? `Rewards are claimed at the cafe. Once you're there (within ${CLAIM_RADIUS_M} m), you can claim.`
            : location.status === 'locating' ? 'Finding your location…' : locationHelp(location.status)}
        </Text>
        {location.status !== 'ok' && location.status !== 'locating' ? (
          <Pressable onPress={locate} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.locationRetry}>Try again</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>Nearby Cafes</Text>

      {cafes.map((cafe) => (
        <Pressable
          key={cafe.id}
          style={({ pressed }) => [
            styles.cafeCard,
            selectedCafe?.id === cafe.id && styles.selectedCafe,
            pressed && styles.pressed,
          ]}
          onPress={() => chooseCafe(cafe)}
        >
          <View style={styles.cafeCopy}>
            <Text style={styles.cafeName}>{cafe.name}</Text>
            <Text style={styles.distance}>
              {cafe.proximity ? `${formatDistance(cafe.proximity.meters)} away` : 'Distance unknown'}
            </Text>
          </View>
          {cafe.proximity?.near ? (
            <View style={styles.herePill}><Text style={styles.herePillText}>You're here</Text></View>
          ) : null}
        </Pressable>
      ))}

      {selectedCafe ? (
        <View style={styles.rewardsSection}>
          <Text style={styles.sectionTitle}>Available Rewards</Text>

          {selectedCafe.rewards.map((reward) => {
            const affordable = canAfford(reward.points);
            return (
              <Pressable
                key={reward.id}
                disabled={!affordable}
                style={({ pressed }) => [
                  styles.rewardCard,
                  selectedReward?.id === reward.id && styles.selectedReward,
                  !affordable && styles.rewardCardLocked,
                  pressed && styles.pressed,
                ]}
                onPress={() => { setSelectedReward(reward); setClaimError(''); }}
                accessibilityState={{ disabled: !affordable }}
                accessibilityLabel={affordable
                  ? `${reward.name}, ${reward.points} points`
                  : `${reward.name}, ${reward.points} points, need ${reward.points - balance} more`}
              >
                <View>
                  <Text style={styles.rewardName}>{reward.name}</Text>
                  <Text style={styles.rewardPoints}>{reward.points} pts</Text>
                </View>
                {ready && !affordable ? (
                  <Text style={styles.needMore}>Need {reward.points - balance} more pts</Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {selectedReward ? (
        <>
          <Pressable
            disabled={!ready || submitting || !canAfford(selectedReward.points) || (unlocked && !atSelectedCafe)}
            style={({ pressed }) => [
              styles.confirmButton,
              (!ready || submitting || !canAfford(selectedReward.points) || (unlocked && !atSelectedCafe)) && styles.disabledButton,
              pressed && styles.pressed,
            ]}
            onPress={confirmReward}
          >
            <Text style={styles.confirmButtonText}>
              {!ready ? 'Loading claims…' : submitting ? 'Confirming…' : atSelectedCafe || !unlocked ? 'Claim Reward' : `Claim at ${selectedCafe.name}`}
            </Text>
          </Pressable>
          {unlocked && !atSelectedCafe ? (
            <Text style={styles.claimHint}>
              {selectedProximity?.imprecise
                ? 'Your location isn’t precise enough yet to confirm you’re at the cafe. Try again in a moment.'
                : selectedProximity
                  ? `You're ${formatDistance(selectedProximity.meters)} from ${selectedCafe.name}. You can claim this once you're there.`
                  : `We need your location to confirm you're at ${selectedCafe.name}.`}
            </Text>
          ) : null}
        </>
      ) : null}

      <VerificationPrompt
        visible={lockPrompt}
        microchip={user ? microchip : { ...microchip, status: 'guest' }}
        onClose={() => setLockPrompt(false)}
        onAddMicrochip={() => { setLockPrompt(false); navigation.navigate('DogProfile', { editMicrochip: true }); }}
      />
    </ScrollView>
    </SafeAreaView>
  );
}

// Shown when someone tries to claim before their dog's microchip is confirmed.
function VerificationPrompt({ visible, microchip, onClose, onAddMicrochip }) {
  const status = microchip.status;
  const content = status === 'pending' ? {
    title: 'Microchip pending',
    body: `Your dog's microchip ID (${formatMicrochip(microchip.number)}) is pending. You can claim rewards as soon as it's confirmed.`,
    canAdd: false,
  } : status === 'rejected' ? {
    title: 'Microchip not confirmed',
    body: `We couldn't confirm your dog's microchip ID.${microchip.reviewNote ? ` ${microchip.reviewNote}` : ''} Check the ID and update it in your dog's profile to unlock rewards.`,
    canAdd: true, addLabel: 'Update microchip',
  } : status === 'guest' ? {
    title: 'Dog verification needed',
    body: "Rewards need an account so we can confirm your dog's microchip. Create an account or sign in to claim rewards.",
    canAdd: false,
  } : status === 'loading' ? {
    title: 'Checking your dog',
    body: "We're still loading your dog's verification. Try again in a moment.",
    canAdd: false,
  } : {
    title: 'Dog verification needed',
    body: "To claim rewards we need to confirm your dog's microchip ID (15 digits, on their registration papers or from your vet). You can add it in your dog's profile.",
    canAdd: true, addLabel: 'Add microchip',
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.promptBackdrop}>
        <View style={styles.promptCard} accessibilityRole="alert">
          <Text style={styles.promptTitle}>{content.title}</Text>
          <Text style={styles.promptBody}>{content.body}</Text>
          <View style={styles.promptActions}>
            <Pressable onPress={onClose} style={({ pressed }) => [styles.promptButton, styles.promptSecondary, pressed && styles.pressed]} accessibilityRole="button">
              <Text style={styles.promptSecondaryText}>{content.canAdd ? 'Never mind' : 'OK'}</Text>
            </Pressable>
            {content.canAdd ? (
              <Pressable onPress={onAddMicrochip} style={({ pressed }) => [styles.promptButton, styles.promptPrimary, pressed && styles.pressed]} accessibilityRole="button">
                <Text style={styles.promptPrimaryText}>{content.addLabel}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0EEE9',
  },
  content: {
    padding: 20,
    paddingBottom: 36,
  },
  lockNote: {
    marginTop: 14,
    backgroundColor: '#F7E4DE',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 3,
  },
  lockNoteTitle: {
    color: '#CD533B',
    fontSize: 14,
    fontWeight: '800',
  },
  lockButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#CD533B',
  },
  lockButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  lockNoteText: {
    color: '#263238',
    fontSize: 13,
    lineHeight: 18,
  },
  promptBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 50, 56, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  promptCard: {
    backgroundColor: '#FFFCF7',
    borderRadius: 22,
    padding: 20,
    gap: 10,
  },
  promptTitle: {
    color: '#263238',
    fontSize: 19,
    fontWeight: '800',
  },
  promptBody: {
    color: '#263238',
    fontSize: 14,
    lineHeight: 20,
  },
  promptActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  promptButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptSecondary: {
    backgroundColor: '#EFE9DF',
  },
  promptSecondaryText: {
    color: '#687078',
    fontSize: 15,
    fontWeight: '800',
  },
  promptPrimary: {
    backgroundColor: '#CD533B',
  },
  promptPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#F0EEE9',
  },
  backButton: {
    marginTop: 4,
    minHeight: 40,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  backText: {
    color: '#CD533B',
    fontSize: 16,
    fontWeight: '700',
  },
  locationNote: {
    marginTop: 14,
    backgroundColor: '#FFFCF7',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 6,
  },
  locationNoteOk: {
    backgroundColor: '#DDE6EE',
  },
  locationNoteText: {
    color: '#263238',
    fontSize: 13,
    lineHeight: 18,
  },
  locationRetry: {
    color: '#CD533B',
    fontSize: 13,
    fontWeight: '800',
  },
  cafeCopy: {
    flex: 1,
  },
  herePill: {
    backgroundColor: '#E9EECF',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  herePillText: {
    color: '#617005',
    fontSize: 12,
    fontWeight: '800',
  },
  claimHint: {
    color: '#687078',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 10,
  },
  header: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#263238',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 16,
    color: '#687078',
  },
  sectionTitle: {
    marginTop: 28,
    marginBottom: 12,
    fontSize: 20,
    fontWeight: '800',
    color: '#263238',
  },
  error: {
    marginTop: 12,
    color: '#B3261E',
    fontSize: 14,
    fontWeight: '600',
  },
  cafeCard: {
    backgroundColor: '#FFFCF7',
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cafeName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#263238',
  },
  distance: {
    marginTop: 6,
    fontSize: 14,
    color: '#687078',
  },
  selectedCafe: {
    borderWidth: 2,
    borderColor: '#CD533B',
  },
  pressed: {
    opacity: 0.8,
  },
  rewardsSection: {
    marginTop: 4,
  },
  rewardCard: {
    backgroundColor: '#FFFCF7',
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rewardCardLocked: {
    opacity: 0.55,
  },
  needMore: {
    color: '#CD533B',
    fontSize: 13,
    fontWeight: '700',
  },
  balanceCard: {
    marginTop: 16,
    backgroundColor: '#CD533B',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabel: {
    color: '#F7E4DE',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  balanceValue: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  rewardName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#263238',
  },
  rewardPoints: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '700',
    color: '#CD533B',
  },
  selectedReward: {
    borderWidth: 2,
    borderColor: '#CD533B',
  },
  confirmButton: {
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: '#CD533B',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },

  // Too Good To Go-style claim detail
  statusBanner: {
    marginTop: 8,
    minHeight: 58,
    borderRadius: 18,
    backgroundColor: '#CD533B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  collectedBanner: {
    backgroundColor: '#617005',
  },
  statusIcon: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  orderCard: {
    marginTop: 12,
    backgroundColor: '#FFFCF7',
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
  },
  orderTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#263238',
    textAlign: 'center',
  },
  quantityCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#CD533B',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  quantityText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  rewardNameLarge: {
    marginTop: 18,
    fontSize: 22,
    fontWeight: '800',
    color: '#263238',
    textAlign: 'center',
  },
  cafeNameLarge: {
    marginTop: 5,
    fontSize: 17,
    color: '#687078',
    textAlign: 'center',
  },
  fieldLabel: {
    marginTop: 20,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: '#687078',
  },
  claimIdBox: {
    marginTop: 8,
    backgroundColor: '#CD533B',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  claimId: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  divider: {
    alignSelf: 'stretch',
    height: 1,
    backgroundColor: '#D8D4CC',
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
    color: '#263238',
  },
  instruction: {
    marginTop: 18,
    fontSize: 15,
    lineHeight: 22,
    color: '#687078',
    textAlign: 'center',
  },
  successCard: {
    marginTop: 18,
    backgroundColor: '#E6EBCB',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
  },
  successIcon: {
    fontSize: 32,
    fontWeight: '900',
    color: '#617005',
  },
  successTitle: {
    marginTop: 6,
    fontSize: 19,
    fontWeight: '800',
    color: '#263238',
  },
  successText: {
    marginTop: 6,
    color: '#687078',
    textAlign: 'center',
    lineHeight: 20,
  },
  historyButton: {
    marginTop: 14,
    minHeight: 52,
    borderRadius: 18,
    backgroundColor: '#263238',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyButtonPressed: {
    opacity: 0.85,
  },
  historyButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryButton: {
    marginTop: 14,
    minHeight: 52,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#CD533B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#CD533B',
    fontSize: 16,
    fontWeight: '800',
  },
});
