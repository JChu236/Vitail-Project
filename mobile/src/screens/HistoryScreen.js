import { useEffect, useRef, useState } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useWalk } from '../context/WalkContext';
import { useRewards } from '../context/RewardContext';
import usePlaces from '../hooks/usePlaces';
import DogAvatarButton from '../components/DogAvatarButton';
import HistoryRow from '../components/history/HistoryRow';
import HistoryFilterSheet from '../components/history/HistoryFilterSheet';
import {
  EMPTY_HISTORY_RANGE,
  compileHistoryRange,
  matchesHistoryRange,
  rangeIsActive,
  sliderMax,
} from '../services/historyFilters';
import { groupHistoryRows, historyPage } from '../services/historyGroups';
import { PAGE_SIZE } from '../services/paging';
import { buildHistoryEntries, matchesHistoryTab } from '../services/historyEntries';
import { COLORS } from '../theme/colors';

const TABS = [
  ['all', 'All'],
  ['walk', 'Walks'],
  ['checkin', 'Check-ins'],
  ['claim', 'Claims'],
];

export default function HistoryScreen({ navigation, route }) {
  const { walkDays, walks, pointRecords, checkins, ready: walkReady, error } = useWalk();
  const { claims, balance, ready: rewardsReady } = useRewards();
  // Names for place check-ins (dog parks, restaurants, cafes).
  const { places } = usePlaces();
  const ready = walkReady && rewardsReady;
  const [filter, setFilter] = useState('all');
  const [rangeInput, setRangeInput] = useState({ ...EMPTY_HISTORY_RANGE });
  const [range, setRange] = useState(() => compileHistoryRange(EMPTY_HISTORY_RANGE));
  const [rangeOpen, setRangeOpen] = useState(false);
  // A new key each time the filter opens, so it starts from the current filter.
  const [sheetKey, setSheetKey] = useState(0);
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
    setSheetKey((k) => k + 1);
    setRangeOpen(true);
  };
  const applyRange = (normalized) => {
    setRange(compileHistoryRange(normalized));
    setPageStart(0);
    setRangeInput(normalized);
    setRangeOpen(false);
    scrollToTop();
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
    return <HistoryRow item={item} places={places} navigation={navigation} />;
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

      <HistoryFilterSheet
        key={sheetKey}
        visible={rangeOpen}
        current={rangeInput}
        pointsTop={pointsTop}
        onApply={applyRange}
        onClose={() => setRangeOpen(false)}
      />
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
  pressed: { opacity: 0.78 },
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
  note: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginVertical: 6 },
  error: { color: COLORS.primary },
});
