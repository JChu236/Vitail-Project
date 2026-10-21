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
import { useRewards } from '../context/IntegratedRewardContext';
import { useRoute } from '@react-navigation/native';
import { REWARD_TEST_MODE } from '../services/rewardConfig';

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


function SwipeToCollect({ onComplete, disabled = false, disabledReason = 'Please wait…' }) {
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
      useNativeDriver: false,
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
      useNativeDriver: false,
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
    outputRange: ['#0F4C81', '#FFFFFF'],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={[styles.swipeTrack, disabled && styles.swipeTrackDisabled]}
      onLayout={handleLayout}
      accessibilityRole="button"
      accessibilityLabel={
        disabled ? disabledReason : 'Swipe to collect reward'
      }
      accessibilityState={{ disabled }}
      accessibilityHint="Swipe the circle to the right to confirm collection"
    >
      <Animated.Text style={[styles.swipeText, { color: swipeTextColor }]}>
        {disabled ? disabledReason : completing ? 'Collecting…' : 'Swipe to collect'}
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

export default function RewardClaimScreen({ navigation }) {
  const { ready, error, claims, createClaim, markCollected, pointsBalance, saving, isWalking } = useRewards();
  const route = useRoute();

  const [selectedCafe, setSelectedCafe] = useState(null);
  const [selectedReward, setSelectedReward] = useState(null);
  const [activeClaim, setActiveClaim] = useState(null);
  const [claimError, setClaimError] = useState('');
  const [sliderKey, setSliderKey] = useState(0);
  const requestId = useRef(null);
  const busy = saving || isWalking;

  useEffect(() => {
    if (route.params?.claimId || !route.params?.cafeId) return;
    const cafe = CAFES.find((c) => c.id === route.params.cafeId);
    const reward = cafe?.rewards.find((r) => r.id === route.params.rewardId);
    if (cafe && reward) {
      setActiveClaim(null); setSelectedCafe(cafe); setSelectedReward(reward);
      requestId.current = null; setClaimError('');
    }
  }, [route.params?.claimId, route.params?.cafeId, route.params?.rewardId]);

  // History can open this screen with a claimId. Rehydrate the exact claim
  // so the user returns to the same swipe-to-collect UI rather than creating
  // a new claim.
  useEffect(() => {
    const claimId = route.params?.claimId;
    if (!claimId || !ready) return;

    const claim = claims.find((item) => item.claimId === claimId);
    if (claim) {
      setActiveClaim(claim);
      setSelectedCafe(null);
      setSelectedReward(null);
      setClaimError('');
    }
  }, [route.params?.claimId, claims, ready]);

  function chooseCafe(cafe) {
    if (busy) return;
    requestId.current = null;
    setSelectedCafe(cafe);
    setSelectedReward(null);
    setClaimError('');
  }

  async function confirmReward() {
    if (!selectedCafe || !selectedReward || busy) return;

    try {
      requestId.current ||= `VT${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
      const claim = await createClaim({
        claimId: requestId.current,
        cafe: selectedCafe,
        reward: selectedReward,
      });
      setActiveClaim(claim);
      setClaimError('');
    } catch (e) {
      setClaimError(e.message || 'Unable to create reward claim.');
    }
  }

  async function collectReward() {
    if (!activeClaim || busy || (activeClaim.paymentPending && pointsBalance < activeClaim.points)) return;

    try {
      const updated = await markCollected(activeClaim.claimId);
      setActiveClaim(updated); setClaimError('');
    } catch (e) {
      setClaimError(e.message || 'Could not save collection. Please swipe again.');
      setSliderKey((key) => key + 1);
    }
  }

  if (activeClaim) {
    const collected = activeClaim.status === 'collected';
    const needsPoints = !!activeClaim.paymentPending && pointsBalance < activeClaim.points;

    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.statusBanner, collected && styles.collectedBanner]}>
          <Text style={styles.statusIcon}>{collected ? '✓' : '○'}</Text>
          <Text style={styles.statusText}>
            {collected ? 'Collected' : needsPoints ? 'Waiting for points' : 'Ready to collect'}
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
              <Text style={styles.fieldLabel}>{activeClaim.paymentPending ? 'SELECTED' : 'CLAIMED'}</Text>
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
              {activeClaim.paymentPending ? 'This reward is selected. Earn enough points before collecting it.' : 'Show this claim ID to the cafe staff, then mark the reward as collected when you receive it.'}
            </Text>

            {activeClaim.paymentPending ? <Text style={styles.instruction}>{needsPoints ? `${activeClaim.points - pointsBalance} more points needed. This selection is saved for later.` : `${activeClaim.points} points will be charged when you swipe to collect.`}</Text> : null}
            <SwipeToCollect key={`${activeClaim.claimId}:${sliderKey}:${busy}:${needsPoints}`} onComplete={collectReward} disabled={busy || needsPoints} disabledReason={needsPoints ? 'Not enough points' : 'Please wait…'} />
            {claimError ? <Text accessibilityRole="alert" style={styles.error}>{claimError}</Text> : null}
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
            accessibilityRole="button"
            accessibilityLabel="Done, return to Points History"
            style={styles.confirmButton}
            onPress={() => {
              navigation.setParams({ claimId: undefined, cafeId: undefined, rewardId: undefined });
              requestId.current = null;
              setActiveClaim(null);
              setSelectedCafe(null);
              setSelectedReward(null);
              navigation.navigate('Points History');
            }}
          >
            <Text style={styles.confirmButtonText}>{collected ? 'Done' : 'Back to History'}</Text>
          </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => {
            navigation.setParams({ claimId: undefined, cafeId: undefined, rewardId: undefined });
            requestId.current = null;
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
      <Text style={styles.title}>Walk Complete</Text>
      <Text style={styles.subtitle}>Choose a cafe</Text>
      <Text style={styles.subtitle}>Balance: {pointsBalance} pts</Text>
      {REWARD_TEST_MODE ? <Text style={styles.subtitle}>Test mode · rewards cost 0 pts</Text> : null}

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

          {selectedCafe.rewards.map((reward) => (
            <Pressable
              key={reward.id}
              style={({ pressed }) => [
                styles.rewardCard,
                selectedReward?.id === reward.id && styles.selectedReward,
                pressed && styles.pressed,
              ]}
              onPress={() => { if (!busy) { requestId.current = null; setSelectedReward(reward); } }}
            >
              <View>
                <Text style={styles.rewardName}>{reward.name}</Text>
                <Text style={styles.rewardPoints}>{REWARD_TEST_MODE ? 0 : reward.points} pts</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {selectedReward ? (
        <Pressable
          disabled={!ready || busy}
          style={({ pressed }) => [
            styles.confirmButton,
            (!ready || busy) && styles.disabledButton,
            pressed && styles.pressed,
          ]}
          onPress={confirmReward}
        >
          <Text style={styles.confirmButtonText}>
            {!ready ? 'Loading claims…' : busy ? 'Please wait…' : !REWARD_TEST_MODE && pointsBalance < selectedReward.points ? 'Select Reward' : 'Claim Reward'}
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
  title: {
    marginTop: 40,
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
    borderColor: '#0F4C81',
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
    color: '#0F4C81',
  },
  selectedReward: {
    borderWidth: 2,
    borderColor: '#0F4C81',
  },
  confirmButton: {
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: '#0F4C81',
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
    backgroundColor: '#0F4C81',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  collectedBanner: {
    backgroundColor: '#2E6B57',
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
    backgroundColor: '#0F4C81',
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
    backgroundColor: '#0F4C81',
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
    borderColor: '#0F4C81',
    backgroundColor: '#FFFCF7',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  swipeTrackDisabled: {
    opacity: 0.55,
  },
  swipeText: {
    color: '#0F4C81',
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
    backgroundColor: '#0F4C81',
    borderRadius: 32,
  },
  swipeThumb: {
    position: 'absolute',
    left: 5,
    top: 1,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#0F4C81',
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
    backgroundColor: '#2E6B57',
  },
  swipeThumbIcon: {
    color: '#FFFFFF',
    fontSize: 42,
    lineHeight: 42,
    fontWeight: '300',
    marginTop: -4,
  },

  secondaryButton: {
    marginTop: 14,
    minHeight: 52,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#0F4C81',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#0F4C81',
    fontSize: 16,
    fontWeight: '800',
  },
});
