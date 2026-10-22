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
import { Ionicons } from '@expo/vector-icons';
import DogAvatarButton from '../components/DogAvatarButton';
import SwipeToConfirm from '../components/SwipeToConfirm';
import CafeImage from '../components/CafeImage';
import { LockNote, VerificationPrompt } from '../components/RewardLock';
import { useDogProfile } from '../context/DogProfileContext';
import useCafes from '../hooks/useCafes';
import useCurrentFix, { locationHelp } from '../hooks/useCurrentFix';
import { rewardsUnlocked } from '../services/microchip';
import { CLAIM_RADIUS_M, formatDistance } from '../services/rewardDistance';
import { DISTANCE_MAX_KM, NO_VENUE_FILTERS, cafesByDistance, filterVenues, venueFiltersActive, venueIcon } from '../services/cafes';
import RangeSlider from '../components/RangeSlider';
import Svg, { Path } from 'react-native-svg';
import { pageOf } from '../services/historyGroups';
import { COLORS } from '../theme/colors';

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
  const { ready, error, claims, markCollected, cancelClaim, balance, heldPoints, available } = useRewards();
  const route = useRoute();
  const navigation = useNavigation();
  const { cafes: allCafes } = useCafes();

  const [activeClaim, setActiveClaim] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  // Which 10 venues are showing (0 = the closest; see pageOf).
  const [pageStart, setPageStart] = useState(0);
  // Type (all / restaurants / cafes), open now, and distance (0–10 km).
  const [filters, setFilters] = useState(NO_VENUE_FILTERS);
  // The filters open from the funnel button beside the heading (like History).
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtering = venueFiltersActive(filters);
  const changeFilters = (change) => { setFilters((previous) => ({ ...previous, ...change })); setPageStart(0); };
  // Each visit starts with the closest 10 again; coming back from a venue's page
  // keeps the list as it was, so the venue just viewed is still there.
  const openedCafe = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!openedCafe.current) setPageStart(0);
    openedCafe.current = false;
  }, []));
  // The last "open this claim" request handled, so tapping the same claim again
  // in History reopens it, but later claim updates don't pull it back open.
  const handledOpen = useRef(null);
  // Where the user is, for distances and to check they're at the cafe.
  const location = useCurrentFix();
  // Rewards unlock once the dog's microchip is confirmed by the team.
  const { microchip } = useDogProfile();
  const unlocked = rewardsUnlocked(microchip);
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

  const cafes = filterVenues(cafesByDistance(allCafes, location.fix), filters);
  const page = pageOf(cafes, pageStart);
  const pageLabel = page.total > page.items.length ? `${page.start + 1}–${page.start + page.items.length} of ${page.total}` : `${page.total}`;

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

  function cancelActiveClaim() {
    if (!activeClaim) return;
    cancelClaim(activeClaim.claimId);
    setActiveClaim((previous) => (previous ? { ...previous, status: 'cancelled', cancelledAt: new Date().toISOString() } : previous));
    setConfirmCancel(false);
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
    const cancelled = activeClaim.status === 'cancelled';
    const onHold = activeClaim.status === 'ready' && activeClaim.held === true;

    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
              <Text style={styles.fieldLabel}>{onHold ? 'ON HOLD' : cancelled ? 'RELEASED' : 'POINTS'}</Text>
              <Text style={styles.infoValue}>{activeClaim.points} pts</Text>
            </View>
          </View>
        </View>

        {cancelled ? (
          <View style={styles.cancelledCard}>
            <Text style={styles.successTitle}>Claim cancelled</Text>
            <Text style={styles.successText}>
              The {activeClaim.points} pts on hold are back in your balance.
            </Text>
          </View>
        ) : !collected ? (
          <>
            <Text style={styles.instruction}>
              Show this claim ID to the venue staff, then swipe when you receive it.
              {onHold ? ` The ${activeClaim.points} pts are on hold and only come off your balance when you swipe.` : ''}
            </Text>

            <SwipeToConfirm onComplete={collectReward} />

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
      <Modal visible={confirmCancel} transparent animationType="fade" onRequestClose={() => setConfirmCancel(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard} accessibilityRole="alert">
            <Text style={styles.modalTitle}>Cancel this claim?</Text>
            <Text style={styles.modalBody}>
              {activeClaim.rewardName} at {activeClaim.cafeName}. The {activeClaim.points} pts on hold go back to your balance, and the claim ID stops working.
            </Text>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setConfirmCancel(false)} style={({ pressed }) => [styles.modalButton, styles.modalKeep, pressed && styles.pressed]} accessibilityRole="button">
                <Text style={styles.modalKeepText}>Keep it</Text>
              </Pressable>
              <Pressable onPress={cancelActiveClaim} style={({ pressed }) => [styles.modalButton, styles.modalCancel, pressed && styles.pressed]} accessibilityRole="button">
                <Text style={styles.modalCancelText}>Cancel claim</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
        <View style={styles.balanceRight}>
          <Text style={styles.balanceValue}>{ready ? `${balance.toLocaleString()} pts` : '…'}</Text>
          {ready && heldPoints ? <Text style={styles.heldText}>{heldPoints} on hold · {available.toLocaleString()} free</Text> : null}
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!unlocked ? (
        <LockNote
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
        <View style={styles.sectionActions}>
          {cafes.length ? <Text style={styles.sectionCount}>{pageLabel}</Text> : null}
          <Pressable onPress={() => setFiltersOpen((open) => !open)} accessibilityRole="button" accessibilityLabel="Filter venues"
            accessibilityState={{ expanded: filtersOpen, selected: filtering }}
            style={({ pressed }) => [styles.filterButton, filtering && styles.filterButtonOn, pressed && styles.pressed]}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M3 4h18l-7 8v7l-4 2v-9L3 4z" fill="none" stroke={filtering ? COLORS.white : COLORS.primary} strokeWidth={1.8} strokeLinejoin="round" />
            </Svg>
          </Pressable>
        </View>
      </View>

      {filtersOpen ? (
        <View style={styles.filterPanel}>
          <View style={styles.filterChips}>
            {[['all', 'All'], ['restaurant', 'Restaurants'], ['cafe', 'Cafes']].map(([type, label]) => (
              <Pressable key={type} onPress={() => changeFilters({ type })} accessibilityRole="button" accessibilityState={{ selected: filters.type === type }}
                style={({ pressed }) => [styles.chip, filters.type === type && styles.chipOn, pressed && styles.pressed]}>
                <Text style={[styles.chipText, filters.type === type && styles.chipTextOn]}>{label}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => changeFilters({ openOnly: !filters.openOnly })} accessibilityRole="switch" accessibilityState={{ checked: filters.openOnly }}
              style={({ pressed }) => [styles.chip, filters.openOnly && styles.chipOn, pressed && styles.pressed]}>
              <Text style={[styles.chipText, filters.openOnly && styles.chipTextOn]}>Open now</Text>
            </Pressable>
          </View>
          <View style={styles.distanceFilter}>
            <RangeSlider min={0} max={DISTANCE_MAX_KM} step={0.5} unit="km" label="Distance"
              low={filters.minKm} high={filters.maxKm} onChange={(minKm, maxKm) => changeFilters({ minKm, maxKm })} />
            <Text style={styles.distanceHint}>
              {!location.fix ? 'Distance needs your location.' : filters.maxKm >= DISTANCE_MAX_KM ? `At ${DISTANCE_MAX_KM} km this includes anything further.` : ' '}
            </Text>
            {filtering ? (
              <Pressable onPress={() => changeFilters(NO_VENUE_FILTERS)} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.clearFilters}>Clear filters</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
      {!cafes.length ? <Text style={styles.noMatch}>No venues match these filters.</Text> : null}

      {page.prevStart !== null ? (
        <Pressable onPress={() => setPageStart(page.prevStart)} style={({ pressed }) => [styles.showMore, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={styles.showMoreText}>Show closer</Text>
          <Ionicons name="chevron-up" size={18} color={COLORS.primary} />
        </Pressable>
      ) : null}
      {page.items.map((cafe) => {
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
            <CafeImage uri={cafe.imageUrl} icon={venueIcon(cafe)} style={styles.cafeThumb} iconSize={24} />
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
            <Ionicons name="chevron-forward" size={22} color={COLORS.primary} />
          </Pressable>
        );
      })}

      {page.nextStart !== null ? (
        <Pressable onPress={() => setPageStart(page.nextStart)} style={({ pressed }) => [styles.showMore, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={styles.showMoreText}>Show further</Text>
          <Ionicons name="chevron-down" size={18} color={COLORS.primary} />
        </Pressable>
      ) : null}

      <VerificationPrompt
        visible={lockPrompt}
        microchip={microchip}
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
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  filterButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primarySoft,
  },
  filterButtonOn: {
    backgroundColor: COLORS.primary,
  },
  filterPanel: {
    marginBottom: 4,
  },
  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipOn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  chipTextOn: {
    color: COLORS.white,
  },
  distanceFilter: {
    marginTop: 6,
    marginBottom: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  distanceHint: {
    color: COLORS.muted,
    fontSize: 12,
  },
  clearFilters: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 6,
  },
  noMatch: {
    color: COLORS.muted,
    fontSize: 14,
    marginBottom: 12,
  },
  sectionCount: {
    color: COLORS.muted,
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
    color: COLORS.muted,
  },
  openNow: {
    color: COLORS.successText,
    fontWeight: '700',
  },
  cafeRewards: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  showMore: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
    marginBottom: 12,
  },
  showMoreText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '800',
  },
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
  backButton: {
    marginTop: 4,
    minHeight: 40,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  backText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  locationNote: {
    marginTop: 14,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 6,
  },
  locationNoteOk: {
    backgroundColor: COLORS.secondarySoft,
  },
  locationNoteText: {
    color: COLORS.ink,
    fontSize: 13,
    lineHeight: 18,
  },
  locationRetry: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  cafeCopy: {
    flex: 1,
  },
  herePill: {
    backgroundColor: COLORS.successSoft,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  herePillText: {
    color: COLORS.successText,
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
    color: COLORS.ink,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 16,
    color: COLORS.muted,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.ink,
  },
  error: {
    marginTop: 12,
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  cafeCard: {
    backgroundColor: COLORS.card,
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
    color: COLORS.ink,
  },
  distance: {
    marginTop: 3,
    fontSize: 13,
    color: COLORS.muted,
  },
  pressed: {
    opacity: 0.8,
  },
  balanceCard: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabel: {
    color: COLORS.primarySoft,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  balanceRight: {
    alignItems: 'flex-end',
  },
  heldText: {
    color: COLORS.primarySoft,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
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
  balanceValue: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '800',
  },

  // Too Good To Go-style claim detail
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
