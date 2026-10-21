import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRewards } from '../context/RewardContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import DogAvatarButton from '../components/DogAvatarButton';

const CAFES = [
  {
    id: 'paws-and-brew',
    name: 'Cafe1',
    distanceKm: 0.4,
    rewards: [
      { id: 'coffee', name: 'Regular Coffee', points: 300 },
      { id: 'dog-treat', name: 'Dog Treat', points: 180 },
    ],
  },
  {
    id: 'green-leaf',
    name: 'Cafe2',
    distanceKm: 0.8,
    rewards: [
      { id: 'green-tea', name: 'Green Tea', points: 250 },
      { id: 'snack', name: 'Snack', points: 200 },
    ],
  },
  {
    id: 'corner-cafe',
    name: 'Cafe3',
    distanceKm: 1.1,
    rewards: [
      { id: 'latte', name: 'Latte', points: 350 },
      { id: 'cookie', name: 'Cookie', points: 150 },
    ],
  },
];

const formatDate = (isoDate) =>
  new Date(isoDate).toLocaleDateString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });


function SwipeToCollect({ onComplete, disabled = false }) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [completing, setCompleting] = useState(false);
  const slideX = useRef(new Animated.Value(0)).current;
  const maxSlideRef = useRef(0);
  const completingRef = useRef(false);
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
      useNativeDriver: true,
      friction: 7,
      tension: 80,
    }).start();
  };

  const finishCollection = () => {
    const slideDistance = maxSlideRef.current;
    if (disabled || completingRef.current || slideDistance <= 0) return;

    setCompletionState(true);
    Animated.timing(slideX, {
      toValue: slideDistance,
      duration: 180,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onComplete();
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled && !completingRef.current,
      onMoveShouldSetPanResponder: (_, gestureState) =>
        !disabled && !completingRef.current && Math.abs(gestureState.dx) > 4,
      onPanResponderMove: (_, gestureState) => {
        const slideDistance = maxSlideRef.current;
        if (disabled || completingRef.current || slideDistance <= 0) return;
        const next = Math.min(Math.max(gestureState.dx, 0), slideDistance);
        slideX.setValue(next);
      },
      onPanResponderRelease: (_, gestureState) => {
        const slideDistance = maxSlideRef.current;
        if (disabled || completingRef.current || slideDistance <= 0) return;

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
    outputRange: ['#CD533B', '#FFFFFF'],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={[styles.swipeTrack, disabled && styles.swipeTrackDisabled]}
      onLayout={handleLayout}
      accessibilityRole="button"
      accessibilityLabel={
        disabled ? 'Reward already collected' : 'Swipe to collect reward'
      }
      accessibilityHint="Swipe the circle to the right to confirm collection"
    >
      <Animated.Text style={[styles.swipeText, { color: swipeTextColor }]}>
        {completing ? 'Collecting…' : 'Swipe to collect'}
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

    setSubmitting(true);
    setClaimError('');
    try {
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
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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

            <SwipeToCollect onComplete={collectReward} />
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
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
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

      <Text style={styles.sectionTitle}>Nearby Cafes</Text>

      {CAFES.map((cafe) => (
        <Pressable
          key={cafe.id}
          style={({ pressed }) => [
            styles.cafeCard,
            selectedCafe?.id === cafe.id && styles.selectedCafe,
            pressed && styles.pressed,
          ]}
          onPress={() => chooseCafe(cafe)}
        >
          <View>
            <Text style={styles.cafeName}>{cafe.name}</Text>
            <Text style={styles.distance}>
              {cafe.distanceKm.toFixed(1)} km away
            </Text>
          </View>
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
        <Pressable
          disabled={!ready || submitting || !canAfford(selectedReward.points)}
          style={({ pressed }) => [
            styles.confirmButton,
            (!ready || submitting || !canAfford(selectedReward.points)) && styles.disabledButton,
            pressed && styles.pressed,
          ]}
          onPress={confirmReward}
        >
          <Text style={styles.confirmButtonText}>
            {!ready ? 'Loading claims…' : submitting ? 'Confirming…' : 'Claim Reward'}
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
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
  header: {
    marginTop: 40,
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
    marginTop: 28,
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
  swipeTrack: {
    height: 64,
    borderRadius: 32,
    marginTop: 18,
    borderWidth: 2,
    borderColor: '#CD533B',
    backgroundColor: '#FFFCF7',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  swipeTrackDisabled: {
    opacity: 0.55,
  },
  swipeText: {
    color: '#CD533B',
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
    backgroundColor: '#CD533B',
    borderRadius: 32,
  },
  swipeThumb: {
    position: 'absolute',
    left: 5,
    top: 1,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#CD533B',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    shadowColor: '#263238',
    shadowOpacity: 0.16,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  swipeThumbDisabled: {
    backgroundColor: '#617005',
  },
  swipeThumbIcon: {
    color: '#FFFFFF',
    fontSize: 42,
    lineHeight: 42,
    fontWeight: '300',
    marginTop: -4,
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
