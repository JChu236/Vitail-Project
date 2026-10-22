import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRewards } from '../context/RewardContext';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DogAvatarButton from '../components/DogAvatarButton';
import SwipeToConfirm from '../components/SwipeToConfirm';
import CafeImage from '../components/CafeImage';
import { LockNote, VerificationPrompt } from '../components/RewardLock';
import { useDogProfile } from '../context/DogProfileContext';
import { useAuth } from '../context/AuthContext';
import useCafes from '../hooks/useCafes';
import useCurrentFix, { locationHelp } from '../hooks/useCurrentFix';
import { rewardsUnlocked } from '../services/microchip';
import { CLAIM_RADIUS_M, formatDistance } from '../services/rewardDistance';
import { MORE_COUNT, cafesByDistance, visibleCafeCount } from '../services/cafes';

// Partner cafes, nearest first, from the shared `cafes` list in Firestore (see
// hooks/useCafes.js). Each opens its own page (CafeScreen) with its details and
// rewards. A claim made there comes back here to show staff and swipe to collect.

const formatDate = (isoDate) =>
  new Date(isoDate).toLocaleDateString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });


export default function RewardClaimScreen() {
  const { ready, error, claims, markCollected, balance } = useRewards();
  const route = useRoute();
  const navigation = useNavigation();
  const { cafes: allCafes } = useCafes();

  const [activeClaim, setActiveClaim] = useState(null);
  // How many times "Show more" has been pressed (5 cafes, then 3 more each time).
  const [morePresses, setMorePresses] = useState(0);
  // Each visit starts with the nearest 5 again; coming back from a cafe's page
  // keeps the list as it was, so the cafe just viewed is still there.
  const openedCafe = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!openedCafe.current) setMorePresses(0);
    openedCafe.current = false;
  }, []));
  // The last "open this claim" request handled, so tapping the same claim again
  // in History reopens it, but later claim updates don't pull it back open.
  const handledOpen = useRef(null);
  // Where the user is, for distances and to check they're at the cafe.
  const location = useCurrentFix();
  // Rewards unlock once the dog's microchip is confirmed by the team.
  const { microchip } = useDogProfile();
  const { user } = useAuth();
  // Guests can't be verified (there's no account to check), so they're always locked.
  const unlocked = !!user && rewardsUnlocked(microchip);
  const [lockPrompt, setLockPrompt] = useState(false);

  // Back goes to wherever the user came from. A claim made on a cafe's page
  // carries where the user started (`backTo`).
  const fromCafe = route.params?.from === 'cafe';
  const startedFrom = fromCafe ? route.params?.backTo : route.params?.from;
  const origin = route.params?.claimId && !fromCafe ? 'Points History'
    : { walk: 'Map', history: 'Points History', balance: 'Home' }[startedFrom] || 'Home';
  const originLabel = { Map: 'Map', 'Points History': 'History', Home: 'Home' }[origin];
  function goBack() {
    setActiveClaim(null);
    navigation.navigate(origin);
  }
  const backButton = (
    <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={`Back to ${originLabel}`} hitSlop={8} style={styles.backButton}>
      <Text style={styles.backText}>‹ {originLabel}</Text>
    </Pressable>
  );

  const cafes = cafesByDistance(allCafes, location.fix);
  const shown = cafes.slice(0, visibleCafeCount(cafes.length, morePresses));
  const remaining = cafes.length - shown.length;

  // History (or a cafe's page, right after claiming) can open this screen with a
  // claimId. Rehydrate the exact claim so the user returns to the same
  // swipe-to-collect UI rather than creating a new claim.
  useEffect(() => {
    const claimId = route.params?.claimId;
    const request = `${claimId}|${route.params?.openedAt}`;
    if (!claimId || !ready || handledOpen.current === request) return;

    const claim = claims.find((item) => item.claimId === claimId);
    if (claim) {
      handledOpen.current = request;
      setActiveClaim(claim);
    }
  }, [route.params?.claimId, route.params?.openedAt, claims, ready]);

  function openCafe(cafe) {
    openedCafe.current = true;
    navigation.navigate('Cafe', { cafeId: cafe.id, from: startedFrom });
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
            navigation.navigate('Points History');
          }}
          accessibilityRole="button"
        >
          <Text style={styles.historyButtonText}>Back to History</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => setActiveClaim(null)}
          accessibilityRole="button"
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
          <Text style={styles.subtitle}>Choose a venue to see its rewards</Text>
        </View>
        <DogAvatarButton />
      </View>

      <View style={styles.balanceCard} accessibilityLiveRegion="polite">
        <Text style={styles.balanceLabel}>YOUR BALANCE</Text>
        <Text style={styles.balanceValue}>{ready ? `${balance.toLocaleString()} pts` : '…'}</Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!unlocked ? (
        <LockNote
          user={user}
          microchip={microchip}
          onAddMicrochip={() => navigation.navigate('DogProfile', { editMicrochip: true })}
          onExplain={() => setLockPrompt(true)}
        />
      ) : null}

      <View style={[styles.locationNote, location.status === 'ok' && styles.locationNoteOk]} accessibilityLiveRegion="polite">
        <Text style={styles.locationNoteText}>
          {location.status === 'ok' || location.fix
            ? `Rewards are claimed at the venue. Once you're there (within ${CLAIM_RADIUS_M} m), you can claim.`
            : location.status === 'locating' ? 'Finding your location…' : locationHelp(location.status)}
        </Text>
        {location.status !== 'ok' && location.status !== 'locating' ? (
          <Pressable onPress={location.locate} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.locationRetry}>Try again</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>{location.fix ? 'Nearby Venues' : 'Partner Venues'}</Text>
        {cafes.length ? <Text style={styles.sectionCount}>{shown.length} of {cafes.length}</Text> : null}
      </View>

      {shown.map((cafe) => {
        const { status } = cafe;
        const cheapest = cafe.rewards.length ? Math.min(...cafe.rewards.map((r) => r.points)) : null;
        return (
          <Pressable
            key={cafe.id}
            style={({ pressed }) => [styles.cafeCard, pressed && styles.pressed]}
            onPress={() => openCafe(cafe)}
            accessibilityRole="button"
            accessibilityLabel={`${cafe.name}${cafe.proximity ? `, ${formatDistance(cafe.proximity.meters)} away` : ''}, see rewards`}
          >
            <CafeImage uri={cafe.imageUrl} style={styles.cafeThumb} iconSize={24} />
            <View style={styles.cafeCopy}>
              <View style={styles.cafeTitleRow}>
                <Text style={styles.cafeName} numberOfLines={1}>{cafe.name}</Text>
                {cafe.proximity?.near ? (
                  <View style={styles.herePill}><Text style={styles.herePillText}>You're here</Text></View>
                ) : null}
              </View>
              {cafe.address ? <Text style={styles.cafeAddress} numberOfLines={1}>{cafe.address}</Text> : null}
              <Text style={styles.distance} numberOfLines={1}>
                {cafe.proximity ? `${formatDistance(cafe.proximity.meters)} away` : 'Distance unknown'}
                {' · '}
                <Text style={status.open ? styles.openNow : null}>{status.open ? 'Open now' : status.open === false ? 'Closed' : 'Hours not listed'}</Text>
              </Text>
              {cheapest !== null ? (
                <Text style={styles.cafeRewards}>
                  {cafe.rewards.length} {cafe.rewards.length === 1 ? 'reward' : 'rewards'} · from {cheapest} pts
                </Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={22} color="#CD533B" />
          </Pressable>
        );
      })}

      {remaining > 0 ? (
        <Pressable
          onPress={() => setMorePresses((n) => n + 1)}
          style={({ pressed }) => [styles.showMore, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.showMoreText}>Show {Math.min(MORE_COUNT, remaining)} more {Math.min(MORE_COUNT, remaining) === 1 ? 'venue' : 'venues'}</Text>
          <Ionicons name="chevron-down" size={18} color="#CD533B" />
        </Pressable>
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

const styles = StyleSheet.create({
  sectionRow: {
    marginTop: 28,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionCount: {
    color: '#687078',
    fontSize: 13,
    fontWeight: '700',
  },
  cafeThumb: {
    width: 60,
    height: 60,
    borderRadius: 14,
  },
  cafeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cafeAddress: {
    marginTop: 3,
    fontSize: 13,
    color: '#687078',
  },
  openNow: {
    color: '#617005',
    fontWeight: '700',
  },
  cafeRewards: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
    color: '#CD533B',
  },
  showMore: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#CD533B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  showMoreText: {
    color: '#CD533B',
    fontSize: 15,
    fontWeight: '800',
  },
  container: {
    flex: 1,
    backgroundColor: '#F0EEE9',
  },
  content: {
    padding: 20,
    paddingBottom: 36,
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
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cafeName: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#263238',
  },
  distance: {
    marginTop: 3,
    fontSize: 13,
    color: '#687078',
  },
  pressed: {
    opacity: 0.8,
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
