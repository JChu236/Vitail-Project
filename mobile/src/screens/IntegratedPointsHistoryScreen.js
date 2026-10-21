import { useRef, useState } from 'react';
import { Animated, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import HistoryCalendar from '../components/HistoryCalendar';
import { formatDateTyping, normalizeDateInput } from '../services/historyCalendar';
import Svg, { Path } from 'react-native-svg';
import { EMPTY_HISTORY_RANGE, compileHistoryRange, matchesHistoryRange } from '../services/historyFilters';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWalk } from '../context/WalkContext';
import { groupHistoryRows } from '../services/historyGroups';
import { formatHistoryTime } from '../services/pointsLedger';
import { useRewards } from '../context/IntegratedRewardContext';

export default function PointsHistoryScreen({ navigation }) {
  const { history, pointsBalance, ready, error, saving, isWalking } = useWalk();
  const { claims } = useRewards();
  const [filter, setFilter] = useState('all');
  const [rangeInput, setRangeInput] = useState({ ...EMPTY_HISTORY_RANGE });
  const [range, setRange] = useState(() => compileHistoryRange(EMPTY_HISTORY_RANGE));
  const [draftRange, setDraftRange] = useState({ ...EMPTY_HISTORY_RANGE });
  const [rangeOpen, setRangeOpen] = useState(false);
  const [rangeError, setRangeError] = useState('');
  const [calendarField, setCalendarField] = useState(null);
  const rangeActive = Object.values(rangeInput).some(value => value.trim() !== '');
  const openRange = () => { setDraftRange({ ...rangeInput }); setRangeError(''); setCalendarField(null); setRangeOpen(true); };
  const applyRange = () => {
    try {
      const normalized = { ...draftRange, from: normalizeDateInput(draftRange.from), to: normalizeDateInput(draftRange.to) };
      const next = compileHistoryRange(normalized);
      setRange(next); setRangeInput(normalized); setRangeError(''); setRangeOpen(false);
      scrollY.setValue(0); listRef.current?.scrollToOffset({ offset: 0, animated: false });
    } catch (failure) { setRangeError(failure.message); }
  };
  const scrollY = useRef(new Animated.Value(0)).current;
  const listRef = useRef(null);
  const morph = (expanded, collapsed) => scrollY.interpolate({ inputRange: [0, 140], outputRange: [expanded, collapsed], extrapolate: 'clamp' });
  const handleScroll = ({ nativeEvent }) => {
    scrollY.setValue(Math.max(0, nativeEvent.contentOffset.y));
  };
  const selectFilter = (next) => {
    setFilter(next); scrollY.setValue(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const claimForEntry = (entry) => claims.find((c) => entry.id === `reward:${c.claimId}`);
  const imported = claims.filter((c) => !history.some((entry) => entry.id === `reward:${c.claimId}`))
    .map((c) => ({ id: `legacy:${c.claimId}`, type: c.paymentPending ? 'pending-claim' : 'legacy-claim', atMs: Date.parse(c.createdAt), merchant: c.cafeName, item: c.rewardName, claim: c }));
  const records = [...history, ...imported].filter((e) => filter === 'all' || e.type === filter || (filter === 'claim' && ['legacy-claim', 'pending-claim'].includes(e.type))
    || (filter === 'unclaimed' && (e.claim || claimForEntry(e))?.status === 'ready'))
    .filter(entry => matchesHistoryRange(entry, range));
  const groupedRows = groupHistoryRows(records);
  const pendingClaims = claims.filter((claim) => claim.status === 'ready').length;
  const controls = <View style={styles.filters}>
    {[['all', 'All'], ['walk', 'Walks'], ['claim', 'Claims']].map(([id, label]) => (
      <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: filter === id }} onPress={() => selectFilter(id)} style={[styles.tabFilter, filter === id && styles.selected]}><Text style={filter === id ? styles.white : styles.filterText}>{label}</Text></Pressable>
    ))}
    <Pressable accessibilityRole="button" accessibilityState={{ selected: filter === 'unclaimed' }} accessibilityLabel={`Unclaimed Rewards, ${pendingClaims} waiting`} onPress={() => selectFilter('unclaimed')} style={[styles.tabFilter, styles.unclaimedTab, filter === 'unclaimed' && styles.selected]}><Text style={filter === 'unclaimed' ? styles.white : styles.filterText}>Unclaimed ({pendingClaims})</Text></Pressable>
  </View>;
  const header = (
      <Animated.View style={[styles.heading, { paddingTop: morph(8, 4), paddingBottom: morph(14, 8) }]}>
        <Animated.Text style={[styles.expandedTitle, { fontSize: morph(28, 24), lineHeight: morph(34, 30), marginBottom: morph(16, 8) }]}>Points History</Animated.Text>
        <Animated.View style={[styles.expandedBalance, { minHeight: morph(140, 90), paddingVertical: morph(22, 10), paddingHorizontal: morph(22, 16), borderRadius: morph(20, 14), marginBottom: morph(16, 10) }]}>
          <Text style={styles.expandedBalanceLabel}>TOTAL POINTS BALANCE</Text>
          <Animated.Text style={[styles.expandedBalanceValue, { fontSize: morph(34, 30), lineHeight: morph(42, 38) }]}>{ready ? `${pointsBalance.toLocaleString()} pts` : 'Loading…'}</Animated.Text>
        </Animated.View>
        {controls}
        <View style={styles.rangeToolbar}>
          <Text style={[styles.note, styles.rangeHint]}>{rangeActive ? `${records.length} matching records` : 'Tap walks for details · tap pending claims to collect'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Filter history by date and points" accessibilityState={{ selected: rangeActive }} onPress={openRange} style={[styles.rangeIcon, rangeActive && styles.selected]}>
            <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M3 4h18l-7 8v7l-4 2v-9L3 4z" fill="none" stroke={rangeActive ? '#fff' : '#0F4C81'} strokeWidth={1.8} strokeLinejoin="round" /></Svg>
          </Pressable>
        </View>
        {!ready && error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </Animated.View>
  );
  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <View style={styles.content}>
      <FlatList ref={listRef} data={groupedRows} keyExtractor={(e) => e.id} contentContainerStyle={styles.list}
        onScroll={handleScroll} scrollEventThrottle={16}
        ListHeaderComponent={header}
        stickyHeaderIndices={[0]}
        ListFooterComponent={<View>{records.length ? <Text style={styles.note}>Device timezone · active duration excludes pauses.</Text> : null}<Animated.View style={{ height: morph(0, 78) }} /></View>}
        ListEmptyComponent={<Text style={styles.note}>{!ready ? 'Loading history…' : rangeActive ? 'No records match these ranges. Change or reset your filters.' : filter === 'unclaimed' ? 'No rewards waiting for collection.' : 'No records yet. Older daily totals remain in your balance; individual walk details were not saved.'}</Text>}
        renderItem={({ item }) => {
          if (item.type === 'date-heading') return <View style={styles.dateSection}><Text accessibilityRole="header" style={styles.dateTitle}>{item.label}</Text><View style={styles.dateLine} /></View>;
          const claim = item.claim || claimForEntry(item);
          const card = <View style={styles.card}>
            <View style={styles.row}><Text style={styles.cardTitle}>{item.type === 'walk' ? (item.detailsDeleted ? 'Walking points' : 'Walk') : 'Reward claim'}</Text><Text style={[styles.delta, item.type !== 'walk' && styles.spent]}>{item.type === 'walk' ? `+${item.points} pts` : item.type === 'pending-claim' ? `${claim.points} pts needed` : item.type === 'legacy-claim' ? 'Imported' : item.cost === 0 ? '0 pts' : `−${item.cost} pts`}</Text></View>
            {item.type === 'walk' ? <>
              <Text style={styles.detail}>Date earned: {formatHistoryTime(item.atMs)}</Text>
              {item.detailsDeleted ? <Text style={styles.note}>Walk details deleted · points transaction retained.</Text> : null}
            </> : <>
              <Text style={styles.detail}>Date: {formatHistoryTime(item.atMs)}</Text>
              <Text style={styles.detail}>Merchant: {item.merchant}</Text>
              <Text style={styles.detail}>Reward: {item.item}</Text>
              {item.testRedemption ? <Text style={styles.note}>Test redemption · no points charged.</Text> : null}
              {claim ? <>
                <Text style={styles.detail}>Claim ID: {claim.claimId}</Text>
                <Text style={styles.detail}>Status: {claim.status === 'collected' ? 'Collected' : claim.paymentPending ? 'Selected · points not yet charged' : 'Ready to collect'}</Text>
                {claim.status === 'collected' ? <Text style={styles.detail}>Collected: {formatHistoryTime(Date.parse(claim.collectedAt))}</Text> :
                  <Text style={styles.back}>Tap to open · swipe to collect ›</Text>}
                {item.type === 'legacy-claim' ? <Text style={styles.note}>The original app did not record a points charge for this claim.</Text> : null}
              </> : null}
            </>}
          </View>;
          if (claim?.status === 'ready') return <Pressable disabled={!ready || saving || isWalking} accessibilityRole="button" accessibilityState={{ disabled: !ready || saving || isWalking }} accessibilityLabel={`Collect ${item.item} from ${item.merchant}`} onPress={() => navigation.navigate('Rewards', { claimId: claim.claimId, cafeId: undefined, rewardId: undefined })}>{card}</Pressable>;
          return item.type === 'walk' && !item.detailsDeleted ?
            <Pressable accessibilityRole="button" accessibilityLabel={`Open walk details, ${formatHistoryTime(item.atMs)}, ${item.points} points`} onPress={() => navigation.navigate('WalkDetails', { walkId: item.id })}>{card}</Pressable> : card;
        }} />
      </View>
      <Modal visible={rangeOpen} transparent animationType="slide" onRequestClose={() => setRangeOpen(false)}>
        <KeyboardAvoidingView style={styles.rangeOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <SafeAreaView style={styles.rangeDialog} edges={['bottom']}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.rangeForm}>
              <Text accessibilityRole="header" style={styles.rangeTitle}>Date & points</Text>
              <Text style={styles.note}>Dates use your device timezone. Leave a limit blank for any value.</Text>
              {[['from', 'From date', 'YYYY-MM-DD'], ['to', 'To date (inclusive)', 'YYYY-MM-DD'], ['minPoints', 'Minimum points', 'e.g. -20'], ['maxPoints', 'Maximum points', 'e.g. 40']].map(([key, label, placeholder]) => <View key={key} style={styles.rangeField}>
                <Text style={styles.detail}>{label}</Text>
                <View style={styles.dateInputRow}>
                  <TextInput accessibilityLabel={label} value={draftRange[key]} onFocus={() => setCalendarField(null)} onChangeText={value => { setDraftRange(previous => ({ ...previous, [key]: key === 'from' || key === 'to' ? formatDateTyping(value) : value })); setRangeError(''); }} onBlur={() => { if (key === 'from' || key === 'to') setDraftRange(previous => ({ ...previous, [key]: normalizeDateInput(previous[key]) })); }} placeholder={placeholder} placeholderTextColor="#687078" autoCapitalize="none" autoCorrect={false} style={[styles.rangeInput, styles.dateInput]} />
                  {key === 'from' || key === 'to' ? <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${label.toLowerCase()} in calendar`} accessibilityState={{ expanded: calendarField === key }} onPress={() => { Keyboard.dismiss(); setCalendarField(previous => previous === key ? null : key); }} style={styles.calendarIcon}>
                    <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2zM7 2v5M17 2v5M3 10h18" fill="none" stroke="#0F4C81" strokeWidth={1.8} strokeLinejoin="round" /></Svg>
                  </Pressable> : null}
                </View>
                {calendarField === key ? <HistoryCalendar key={key} value={normalizeDateInput(draftRange[key])} onSelect={date => { setDraftRange(previous => ({ ...previous, [key]: date })); setRangeError(''); setCalendarField(null); }} onClose={() => setCalendarField(null)} /> : null}
              </View>)}
              <Text style={styles.note}>Earned points are positive; spending is negative. Imported or unpaid claims without a spending transaction are excluded when a points limit is set.</Text>
              {rangeError ? <Text accessibilityRole="alert" style={styles.error}>{rangeError}</Text> : null}
              <View style={styles.rangeActions}>
                <Pressable accessibilityRole="button" onPress={() => { setDraftRange({ ...EMPTY_HISTORY_RANGE }); setRangeError(''); setCalendarField(null); }} style={styles.filter}><Text style={styles.back}>Reset</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={() => setRangeOpen(false)} style={styles.filter}><Text style={styles.back}>Cancel</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={applyRange} style={[styles.filter, styles.selected]}><Text style={styles.white}>Apply</Text></Pressable>
              </View>
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dateInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' }, dateInput: { flex: 1 }, calendarIcon: { width: 46, height: 46, marginTop: 4, borderRadius: 10, backgroundColor: '#E2DED5', justifyContent: 'center', alignItems: 'center' },
  rangeToolbar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }, rangeHint: { flex: 1 }, rangeIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E2DED5' },
  rangeOverlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }, rangeDialog: { width: '100%', maxWidth: 520, maxHeight: '90%', backgroundColor: '#FFFCF7', borderTopLeftRadius: 24, borderTopRightRadius: 24 }, rangeForm: { padding: 20 }, rangeTitle: { fontSize: 22, fontWeight: '800', color: '#263238' }, rangeField: { marginTop: 12 }, rangeInput: { minHeight: 46, borderWidth: 1, borderColor: '#D5D1C8', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginTop: 4, fontSize: 16, color: '#263238', backgroundColor: '#fff' }, rangeActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
  dateSection: { marginTop: 12, marginBottom: 12 }, dateTitle: { color: '#263238', fontSize: 16, fontWeight: '800', marginBottom: 8 }, dateLine: { height: 1, backgroundColor: '#D5D1C8' },
  page: { flex: 1, backgroundColor: '#F0EEE9' }, content: { flex: 1 }, heading: { backgroundColor: '#F0EEE9' },
  expandedTitle: { color: '#263238', fontWeight: '800' },
  expandedBalance: { width: '100%', backgroundColor: '#0F4C81', justifyContent: 'center' },
  expandedBalanceLabel: { color: '#BDD0E1', fontSize: 12 }, expandedBalanceValue: { color: '#fff', fontWeight: '800', fontSize: 34, marginTop: 8 },
  back: { color: '#0F4C81', fontWeight: '700', fontSize: 14 },
  note: { color: '#687078', fontSize: 12, lineHeight: 17, marginVertical: 6 }, filters: { flexDirection: 'row', backgroundColor: '#E2DED5', borderRadius: 12, padding: 3 },
  tabFilter: { flex: 1, minHeight: 44, borderRadius: 9, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 }, unclaimedTab: { flex: 1.7 }, filterText: { color: '#687078', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  filter: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#fff' }, selected: { backgroundColor: '#0F4C81' }, white: { color: '#fff', fontSize: 13, fontWeight: '700' },
  list: { padding: 16, paddingBottom: 24 }, card: { backgroundColor: '#FFFCF7', borderRadius: 16, padding: 16, marginBottom: 12 }, row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 8 }, cardTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: '#263238' }, delta: { fontSize: 17, fontWeight: '800', color: '#617005' }, spent: { color: '#CD533B' }, detail: { fontSize: 14, color: '#263238', lineHeight: 22, flexShrink: 1 }, error: { color: '#CD533B' },
});
