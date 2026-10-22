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
import ClaimView from '../components/rewards/ClaimView';
import VenueCard from '../components/rewards/VenueCard';
import VenueFilters from '../components/rewards/VenueFilters';
import { LockNote, VerificationPrompt } from '../components/RewardLock';
import { useDogProfile } from '../context/DogProfileContext';
import useCafes from '../hooks/useCafes';
import useCurrentFix, { locationHelp } from '../hooks/useCurrentFix';
import { rewardsUnlocked } from '../services/microchip';
import { CLAIM_RADIUS_M } from '../services/rewardDistance';
import { NO_VENUE_FILTERS, cafesByDistance, filterVenues, venueFiltersActive } from '../services/cafes';
import Svg, { Path } from 'react-native-svg';
import { pageOf } from '../services/historyGroups';
import { COLORS } from '../theme/colors';

// Partner cafes, nearest first, from the shared `cafes` list in Firestore (see
// hooks/useCafes.js). Each opens its own page (CafeScreen) with its details and
// rewards. A claim made there comes back here to show staff and swipe to collect.
// The parts are in components/rewards/: ClaimView (one claim), VenueFilters and
// VenueCard (the venue list).

export default function RewardClaimScreen() {
  const { ready, error, claims, markCollected, cancelClaim, balance, heldPoints, available } = useRewards();
  const route = useRoute();
  const navigation = useNavigation();
  const { cafes: allCafes } = useCafes();

  const [activeClaim, setActiveClaim] = useState(null);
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
    return (
      <ClaimView
        claim={activeClaim}
        backButton={backButton}
        onCollect={collectReward}
        onCancel={cancelActiveClaim}
        onOpenHistory={() => {
          // Leave the claim view so the next visit starts from the cafe list.
          setActiveClaim(null);
          navigation.navigate('Points History');
        }}
        onClaimAnother={() => setActiveClaim(null)}
      />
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

      {filtersOpen ? <VenueFilters filters={filters} onChange={changeFilters} hasLocation={!!location.fix} /> : null}
      {!cafes.length ? <Text style={styles.noMatch}>No venues match these filters.</Text> : null}

      {page.prevStart !== null ? (
        <Pressable onPress={() => setPageStart(page.prevStart)} style={({ pressed }) => [styles.showMore, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={styles.showMoreText}>Show closer</Text>
          <Ionicons name="chevron-up" size={18} color={COLORS.primary} />
        </Pressable>
      ) : null}
      {page.items.map((cafe) => <VenueCard key={cafe.id} cafe={cafe} onPress={() => openCafe(cafe)} />)}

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
  balanceValue: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '800',
  },

  // Too Good To Go-style claim detail
});
