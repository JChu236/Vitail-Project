import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useWalk } from '../context/WalkContext';
import { useRewards } from '../context/RewardContext';
import usePlaces from '../hooks/usePlaces';
import { placeLabel } from '../services/places';
import DogAvatarButton from '../components/DogAvatarButton';
import HistoryCalendar from '../components/HistoryCalendar';
import RangeSlider from '../components/RangeSlider';
import { formatDateTyping, fromIsoDate, normalizeDateInput, toIsoDate } from '../services/historyCalendar';
import {
  EMPTY_HISTORY_RANGE,
  compileHistoryRange,
  matchesHistoryRange,
  rangeIsActive,
  sliderMax,
} from '../services/historyFilters';
import { groupHistoryRows, historyPage } from '../services/historyGroups';
import { PAGE_SIZE } from '../services/paging';
import { CHECKIN_LABELS, checkinStatusLabel } from '../services/vetCouncilCheckins';
import {
  bonusLabel,
  buildHistoryEntries,
  formatDuration,
  formatHistoryTime,
  matchesHistoryTab,
} from '../services/historyEntries';
import { COLORS } from '../theme/colors';

const TABS = [
  ['all', 'All'],
  ['walk', 'Walks'],
  ['checkin', 'Check-ins'],
  ['claim', 'Claims'],
];
const DATE_FIELDS = [
  ['from', 'From date'],
  ['to', 'To date (inclusive)'],
];
const POINT_KINDS = [
  ['earned', 'Points earned'],
  ['spent', 'Points spent'],
];
const SLIDER_STEP = 10;

export default function HistoryScreen({ navigation, route }) {
  const { walkDays, walks, pointRecords, checkins, ready: walkReady, error } = useWalk();
  const { claims, balance, ready: rewardsReady } = useRewards();
  // Names for place check-ins (dog parks, restaurants, cafes).
  const { places } = usePlaces();
  const ready = walkReady && rewardsReady;
  const [filter, setFilter] = useState('all');
  const [rangeInput, setRangeInput] = useState({ ...EMPTY_HISTORY_RANGE });
  const [range, setRange] = useState(() => compileHistoryRange(EMPTY_HISTORY_RANGE));
  const [draftRange, setDraftRange] = useState({ ...EMPTY_HISTORY_RANGE });
  const [rangeOpen, setRangeOpen] = useState(false);
  const [rangeError, setRangeError] = useState('');
  const [calendarField, setCalendarField] = useState(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const listRef = useRef(null);
  // Which 10 records are showing (0 = the newest; see historyPage).
  const [pageStart, setPageStart] = useState(0);
  const rangeActive = rangeIsActive(rangeInput);
  // Slider runs from 0 to the balance rounded up to the next 100 (at least 1000).
  const pointsTop = sliderMax(balance);

  const morph = (expanded, collapsed) =>
    scrollY.interpolate({ inputRange: [0, 140], outputRange: [expanded, collapsed], extrapolate: 'clamp' });
  const scrollToTop = () => {
    scrollY.setValue(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const selectFilter = (next) => {
    setFilter(next);
    setPageStart(0);
    scrollToTop();
  };
  const showPage = (start) => {
    setPageStart(start);
    scrollToTop();
  };
  // Opened from the Check in page: show the Check-ins tab.
  useEffect(() => {
    if (route?.params?.tab) {
      setFilter(route.params.tab);
      setPageStart(0);
      navigation.setParams({ tab: undefined });
    }
  }, [route?.params?.tab, navigation]);
  const openRange = () => {
    setDraftRange({ ...rangeInput, max: rangeInput.max ?? pointsTop, min: Math.min(rangeInput.min, pointsTop) });
    setRangeError('');
    setCalendarField(null);
    setRangeOpen(true);
  };
  // Ticking one box unticks the other; ticking the ticked one clears the points filter.
  const toggleKind = (kind) =>
    setDraftRange((previous) => ({
      ...previous,
      kind: previous.kind === kind ? null : kind,
      min: 0,
      max: pointsTop,
    }));
  const applyRange = () => {
    try {
      const normalized = {
        ...draftRange,
        from: normalizeDateInput(draftRange.from),
        to: normalizeDateInput(draftRange.to),
        // Without a points box ticked there's no points limit.
        ...(draftRange.kind ? {} : { min: 0, max: null }),
      };
      setRange(compileHistoryRange(normalized));
      setPageStart(0);
      setRangeInput(normalized);
      setRangeError('');
      setRangeOpen(false);
      scrollToTop();
    } catch (failure) {
      setRangeError(failure.message);
    }
  };

  const records = buildHistoryEntries({ walkDays, walks, awards: pointRecords, claims, checkins })
    .filter((entry) => matchesHistoryTab(entry, filter))
    .filter((entry) => matchesHistoryRange(entry, range));
  const page = historyPage(records, pageStart);
  const pageLabel =
    page.total > PAGE_SIZE ? `Showing ${page.start + 1}–${page.start + page.records.length} of ${page.total}` : '';
  const groupedRows = [
    ...(page.newerStart !== null ? [{ id: 'page-newer', type: 'page-newer' }] : []),
    ...groupHistoryRows(page.records),
  ];
  const pendingClaims = claims.filter((claim) => claim.status === 'ready').length;

  const controls = (
    <View style={styles.filters}>
      {TABS.map(([id, label]) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityState={{ selected: filter === id }}
          onPress={() => selectFilter(id)}
          style={[styles.tabFilter, id === 'checkin' && styles.checkinTab, filter === id && styles.selected]}
        >
          <Text numberOfLines={1} style={filter === id ? styles.selectedText : styles.filterText}>
            {label}
          </Text>
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: filter === 'unclaimed' }}
        accessibilityLabel={`Unclaimed Rewards, ${pendingClaims} waiting`}
        onPress={() => selectFilter('unclaimed')}
        style={[styles.tabFilter, styles.unclaimedTab, filter === 'unclaimed' && styles.selected]}
      >
        <Text style={filter === 'unclaimed' ? styles.selectedText : styles.filterText}>
          Unclaimed ({pendingClaims})
        </Text>
      </Pressable>
    </View>
  );

  const header = (
    <Animated.View style={[styles.heading, { paddingTop: morph(8, 4), paddingBottom: morph(14, 8) }]}>
      <View style={styles.titleRow}>
        <Animated.Text style={[styles.title, { fontSize: morph(28, 24), lineHeight: morph(34, 30) }]}>
          History
        </Animated.Text>
        {/* Date and points filter, beside the dog photo. */}
        <View style={styles.titleActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filter history by date and points"
            accessibilityState={{ selected: rangeActive }}
            onPress={openRange}
            style={[styles.rangeIcon, rangeActive && styles.selected]}
          >
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path
                d="M3 4h18l-7 8v7l-4 2v-9L3 4z"
                fill="none"
                stroke={rangeActive ? COLORS.white : COLORS.primary}
                strokeWidth={1.8}
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
          <DogAvatarButton />
        </View>
      </View>
      <Animated.View
        style={[
          styles.balanceCard,
          {
            minHeight: morph(140, 90),
            paddingVertical: morph(22, 10),
            paddingHorizontal: morph(22, 16),
            borderRadius: morph(22, 14),
            marginBottom: morph(16, 10),
          },
        ]}
      >
        <View style={styles.balanceCopy}>
          <Text style={styles.balanceLabel}>TOTAL POINTS BALANCE</Text>
          <Animated.Text style={[styles.balanceValue, { fontSize: morph(34, 30), lineHeight: morph(42, 38) }]}>
            {ready ? `${balance.toLocaleString()} pts` : 'Loading…'}
          </Animated.Text>
        </View>
        {/* Spend saved points without starting a walk. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Redeem points for a reward"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={() => navigation.navigate('Rewards', { from: 'history' })}
          style={({ pressed }) => [styles.redeemButton, !ready && styles.redeemDisabled, pressed && styles.pressed]}
        >
          <Text style={styles.redeemText}>Redeem ›</Text>
        </Pressable>
      </Animated.View>
      {controls}
      {rangeActive ? <Text style={[styles.note, styles.rangeHint]}>{records.length} matching records</Text> : null}
      {!ready && error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </Animated.View>
  );

  const emptyText = !ready
    ? 'Loading history…'
    : rangeActive
      ? 'No records match these ranges. Change or reset your filters.'
      : filter === 'unclaimed'
        ? 'No rewards waiting for collection.'
        : filter === 'checkin'
          ? 'No check-ins yet. Tap "Check in" on the Home screen to claim vet or council points.'
          : 'No records yet. Walks, bonuses and reward claims will appear here.';

  function renderItem({ item }) {
    if (item.type === 'page-newer') {
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => showPage(page.newerStart)}
          style={({ pressed }) => [styles.pageButton, pressed && styles.pressed]}
        >
          <Text style={styles.pageButtonText}>Show newer ↑</Text>
          <Text style={styles.pageLabel}>{pageLabel}</Text>
        </Pressable>
      );
    }
    if (item.type === 'date-heading') {
      return (
        <View style={styles.dateSection}>
          <Text accessibilityRole="header" style={styles.dateTitle}>
            {item.label}
          </Text>
          <View style={styles.dateLine} />
        </View>
      );
    }
    if (item.type === 'walk') {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open walk details, ${formatHistoryTime(item.atMs)}, ${item.points} points`}
          onPress={() =>
            navigation.navigate('WalkDetails', item.earlier ? { date: item.date } : { walkId: item.walkId })
          }
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <View style={styles.row}>
            <Text style={styles.cardTitle}>{item.earlier ? 'Earlier walking' : 'Walk'}</Text>
            <Text style={styles.earned}>+{item.points} pts</Text>
          </View>
          {item.earlier ? (
            <Text style={styles.detail}>Walking recorded before walks were saved one by one</Text>
          ) : (
            <Text style={styles.detail}>
              Started: {formatHistoryTime(item.atMs)} · {formatDuration(item.seconds)}
            </Text>
          )}
          <Text style={styles.detail}>Distance: {Math.floor(item.meters).toLocaleString()} m</Text>
          <Text style={styles.link}>View details ›</Text>
        </Pressable>
      );
    }
    if (item.type === 'bonus') {
      return (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>{bonusLabel(item.bonusType)}</Text>
            <Text style={styles.earned}>+{item.points} pts</Text>
          </View>
          <Text style={styles.detail}>Date earned: {formatHistoryTime(item.atMs)}</Text>
        </View>
      );
    }
    if (item.type === 'checkin' && item.checkinType === 'venue_checkin') {
      // Where and when: opens the place's page.
      const place = places.find((pl) => pl.id === item.venueId);
      const kind = place ? placeLabel(place) : 'Place';
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${kind} check-in at ${place ? place.name : 'a place no longer listed'}, ${item.points} points`}
          disabled={!place}
          onPress={() => navigation.navigate('Place', { placeId: item.venueId })}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.cardTitle}>{kind} check-in</Text>
              <Text style={styles.earned}>+{item.points} pts</Text>
            </View>
            <Text style={styles.detail}>Place: {place ? place.name : 'No longer listed'}</Text>
            {place?.address ? <Text style={styles.detail}>Address: {place.address}</Text> : null}
            <Text style={styles.detail}>Checked in: {formatHistoryTime(item.atMs)}</Text>
            {place ? <Text style={styles.link}>See place ›</Text> : null}
          </View>
        </Pressable>
      );
    }
    if (item.type === 'checkin') {
      const statusStyle =
        { approved: styles.statusApproved, rejected: styles.statusRejected }[item.status] || styles.statusPending;
      return (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>{CHECKIN_LABELS[item.checkinType] || 'Check-in'}</Text>
            {Number.isFinite(item.points) ? (
              <Text style={styles.earned}>+{item.points} pts</Text>
            ) : (
              <Text style={[styles.statusPill, statusStyle]}>{checkinStatusLabel(item.status)}</Text>
            )}
          </View>
          <Text style={styles.detail}>Sent: {formatHistoryTime(item.atMs)}</Text>
          <Text style={styles.detail}>Check-in code: {item.code}</Text>
          <Text style={styles.detail}>Your reference: {item.reference}</Text>
          <Text style={styles.detail}>
            Status: {checkinStatusLabel(item.status)}
            {item.status === 'approved' && !Number.isFinite(item.points) ? ' · adding points…' : ''}
          </Text>
          {/* When the team approved (or turned down) it: their reviewedAt, or else when the points were added. */}
          {item.status === 'approved' && Number.isFinite(item.reviewedAt ?? item.awardedAt) ? (
            <Text style={styles.detail}>Approved: {formatHistoryTime(item.reviewedAt ?? item.awardedAt)}</Text>
          ) : null}
          {item.status === 'rejected' && Number.isFinite(item.reviewedAt) ? (
            <Text style={styles.detail}>Reviewed: {formatHistoryTime(item.reviewedAt)}</Text>
          ) : null}
          {item.reviewNote ? <Text style={styles.detail}>Note: {item.reviewNote}</Text> : null}
        </View>
      );
    }
    const { claim } = item;
    const onHold = claim.status === 'ready' && claim.held === true;
    const cancelled = claim.status === 'cancelled';
    const card = (
      <View style={[styles.card, claim.status === 'ready' && styles.readyCard]}>
        <View style={styles.row}>
          <Text style={styles.cardTitle}>Reward claim</Text>
          {/* Points come off only once it's swiped as collected; until then they're on hold. */}
          {cancelled ? (
            <Text style={[styles.statusPill, styles.statusRejected]}>Cancelled</Text>
          ) : onHold ? (
            <Text style={styles.heldPoints}>{item.cost} pts on hold</Text>
          ) : (
            <Text style={styles.spent}>−{item.cost} pts</Text>
          )}
        </View>
        <Text style={styles.detail}>Date: {formatHistoryTime(item.atMs)}</Text>
        <Text style={styles.detail}>Merchant: {item.merchant}</Text>
        <Text style={styles.detail}>Reward: {item.item}</Text>
        <Text style={styles.detail}>Claim ID: {claim.claimId}</Text>
        <Text style={styles.detail}>
          Status:{' '}
          {claim.status === 'collected'
            ? 'Collected'
            : cancelled
              ? `Cancelled · ${claim.points} pts released`
              : 'Ready to collect'}
        </Text>
        {claim.status === 'collected' ? (
          claim.collectedAt ? (
            <Text style={styles.detail}>Collected: {formatHistoryTime(Date.parse(claim.collectedAt))}</Text>
          ) : null
        ) : cancelled ? (
          claim.cancelledAt ? (
            <Text style={styles.detail}>Cancelled: {formatHistoryTime(Date.parse(claim.cancelledAt))}</Text>
          ) : null
        ) : (
          <Text style={styles.link}>Tap to open · swipe to collect{onHold ? ' or cancel' : ''} ›</Text>
        )}
      </View>
    );
    if (claim.status !== 'ready') return card;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Collect ${item.item} from ${item.merchant}`}
        onPress={() => navigation.navigate('Rewards', { claimId: claim.claimId, openedAt: Date.now() })}
        style={({ pressed }) => pressed && styles.pressed}
      >
        {card}
      </Pressable>
    );
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      {/* One page is at most ~21 rows (10 records, their day headings, Show newer): draw it all at once. */}
      <FlatList
        ref={listRef}
        data={groupedRows}
        keyExtractor={(row) => row.id}
        contentContainerStyle={styles.list}
        initialNumToRender={groupedRows.length}
        onScroll={({ nativeEvent }) => scrollY.setValue(Math.max(0, nativeEvent.contentOffset.y))}
        scrollEventThrottle={16}
        ListHeaderComponent={header}
        stickyHeaderIndices={[0]}
        ListFooterComponent={
          <>
            {page.olderStart !== null ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => showPage(page.olderStart)}
                style={({ pressed }) => [styles.pageButton, pressed && styles.pressed]}
              >
                <Text style={styles.pageButtonText}>Show older ↓</Text>
                <Text style={styles.pageLabel}>{pageLabel}</Text>
              </Pressable>
            ) : pageLabel ? (
              <Text style={[styles.note, styles.pageEnd]}>{pageLabel} · that's everything</Text>
            ) : null}
            <Animated.View style={{ height: morph(0, 78) }} />
          </>
        }
        ListEmptyComponent={<Text style={styles.note}>{emptyText}</Text>}
        renderItem={renderItem}
      />

      <Modal visible={rangeOpen} transparent animationType="slide" onRequestClose={() => setRangeOpen(false)}>
        <KeyboardAvoidingView style={styles.rangeOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <SafeAreaView style={styles.rangeDialog} edges={['bottom']}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.rangeForm}>
              <Text accessibilityRole="header" style={styles.rangeTitle}>
                Date & points
              </Text>
              <Text style={styles.note}>Dates are DD/MM/YYYY in your device timezone. Leave a date blank for any.</Text>
              {DATE_FIELDS.map(([key, label]) => (
                <View key={key} style={styles.rangeField}>
                  <Text style={styles.detail}>{label}</Text>
                  <View style={styles.dateInputRow}>
                    <TextInput
                      accessibilityLabel={label}
                      value={draftRange[key]}
                      placeholder="DD/MM/YYYY"
                      placeholderTextColor={COLORS.muted}
                      keyboardType="number-pad"
                      autoCorrect={false}
                      style={[styles.rangeInput, styles.dateInput]}
                      maxLength={10}
                      onFocus={() => setCalendarField(null)}
                      onChangeText={(value) => {
                        setDraftRange((previous) => ({ ...previous, [key]: formatDateTyping(value) }));
                        setRangeError('');
                      }}
                      onBlur={() =>
                        setDraftRange((previous) => ({ ...previous, [key]: normalizeDateInput(previous[key]) }))
                      }
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Choose ${label.toLowerCase()} in calendar`}
                      accessibilityState={{ expanded: calendarField === key }}
                      onPress={() => {
                        Keyboard.dismiss();
                        setCalendarField((previous) => (previous === key ? null : key));
                      }}
                      style={styles.calendarIcon}
                    >
                      <Svg width={24} height={24} viewBox="0 0 24 24">
                        <Path
                          d="M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2zM7 2v5M17 2v5M3 10h18"
                          fill="none"
                          stroke={COLORS.primary}
                          strokeWidth={1.8}
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </Pressable>
                  </View>
                  {calendarField === key ? (
                    <HistoryCalendar
                      key={key}
                      value={toIsoDate(draftRange[key])}
                      onSelect={(iso) => {
                        setDraftRange((previous) => ({ ...previous, [key]: fromIsoDate(iso) }));
                        setRangeError('');
                        setCalendarField(null);
                      }}
                      onClose={() => setCalendarField(null)}
                    />
                  ) : null}
                </View>
              ))}

              <Text style={[styles.detail, styles.pointsHeading]}>Points</Text>
              <Text style={styles.note}>Tick one to filter by how many points were earned or spent.</Text>
              <View style={styles.kindRow}>
                {POINT_KINDS.map(([kind, label]) => {
                  const checked = draftRange.kind === kind;
                  return (
                    <Pressable
                      key={kind}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      aria-checked={checked}
                      accessibilityLabel={label}
                      onPress={() => toggleKind(kind)}
                      style={[styles.kindOption, checked && styles.kindOptionChecked]}
                    >
                      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                        {checked ? <Text style={styles.checkmark}>✓</Text> : null}
                      </View>
                      <Text style={styles.kindLabel}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {draftRange.kind ? (
                <RangeSlider
                  min={0}
                  max={pointsTop}
                  step={SLIDER_STEP}
                  low={draftRange.min}
                  high={draftRange.max ?? pointsTop}
                  label={draftRange.kind === 'earned' ? 'Points earned' : 'Points spent'}
                  onChange={(low, high) => setDraftRange((previous) => ({ ...previous, min: low, max: high }))}
                />
              ) : null}
              {rangeError ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {rangeError}
                </Text>
              ) : null}
              <View style={styles.rangeActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setDraftRange({ ...EMPTY_HISTORY_RANGE, max: pointsTop });
                    setRangeError('');
                    setCalendarField(null);
                  }}
                  style={styles.actionButton}
                >
                  <Text style={styles.link}>Reset</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => setRangeOpen(false)} style={styles.actionButton}>
                  <Text style={styles.link}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={applyRange}
                  style={[styles.actionButton, styles.selected]}
                >
                  <Text style={styles.selectedText}>Apply</Text>
                </Pressable>
              </View>
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
  heading: { backgroundColor: COLORS.parchment },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 14,
  },
  title: { flex: 1, color: COLORS.ink, fontWeight: '800' },
  balanceCard: { width: '100%', backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', gap: 12 },
  balanceCopy: { flex: 1 },
  redeemButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: COLORS.white,
  },
  redeemDisabled: { opacity: 0.6 },
  redeemText: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  balanceLabel: { color: COLORS.primarySoft, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  balanceValue: { color: COLORS.white, fontWeight: '800', marginTop: 8 },
  filters: { flexDirection: 'row', backgroundColor: COLORS.border, borderRadius: 12, padding: 3 },
  tabFilter: {
    flex: 1,
    minHeight: 44,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  unclaimedTab: { flex: 1.7 },
  checkinTab: { flex: 1.45 },
  filterText: { color: COLORS.muted, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  selected: { backgroundColor: COLORS.primary },
  selectedText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  titleActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rangeHint: { marginTop: 6 },
  rangeIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primarySoft,
  },
  dateSection: { marginTop: 12, marginBottom: 12 },
  dateTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  dateLine: { height: 1, backgroundColor: COLORS.border },
  card: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, marginBottom: 12 },
  readyCard: { borderWidth: 1, borderColor: COLORS.primaryBorder },
  pressed: { opacity: 0.78 },
  heldPoints: { color: COLORS.secondary, fontSize: 15, fontWeight: '800' },
  pageButton: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    marginVertical: 8,
  },
  pageButtonText: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  pageLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginTop: 2 },
  pageEnd: { textAlign: 'center', marginVertical: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
  cardTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: COLORS.ink },
  earned: { fontSize: 17, fontWeight: '800', color: COLORS.successText },
  spent: { fontSize: 17, fontWeight: '800', color: COLORS.primary },
  statusPill: {
    fontSize: 12,
    fontWeight: '800',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  statusPending: { color: COLORS.secondary, backgroundColor: COLORS.secondarySoft },
  statusApproved: { color: COLORS.successText, backgroundColor: COLORS.successSoft },
  statusRejected: { color: COLORS.primary, backgroundColor: COLORS.primarySoft },
  detail: { fontSize: 14, color: COLORS.ink, lineHeight: 22, flexShrink: 1 },
  link: { color: COLORS.primary, fontWeight: '700', fontSize: 14, marginTop: 4 },
  note: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginVertical: 6 },
  error: { color: COLORS.primary },
  rangeOverlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: COLORS.backdrop },
  rangeDialog: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  rangeForm: { padding: 20 },
  rangeTitle: { fontSize: 22, fontWeight: '800', color: COLORS.ink },
  rangeField: { marginTop: 12 },
  pointsHeading: { marginTop: 16, fontWeight: '800' },
  kindRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  kindOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  kindOptionChecked: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  checkmark: { color: COLORS.white, fontSize: 14, fontWeight: '900', lineHeight: 16 },
  kindLabel: { color: COLORS.ink, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  dateInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  dateInput: { flex: 1 },
  rangeInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
    fontSize: 16,
    color: COLORS.ink,
    backgroundColor: COLORS.white,
  },
  calendarIcon: {
    width: 46,
    height: 46,
    marginTop: 4,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rangeActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
  actionButton: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: COLORS.white },
});
