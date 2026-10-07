import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import breedsData from '../data/breeds.json';

const COLORS = {
  parchment: '#F0EEE9',
  blue: '#0F4C81',
  copper: '#CD533B',
  moss: '#8EA604',
  ink: '#263238',
  muted: '#687078',
  card: '#FFFCF7',
  track: '#DDD9D0',
  white: '#FFFFFF',
};

const OTHER_ROW = { id: 'other', name: 'Other / not listed' };
const SORTED_BREEDS = [...breedsData].sort((a, b) => a.name.localeCompare(b.name));

function normalize(str) {
  return str.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function filterAndSort(breeds, query) {
  const q = normalize(query.trim());
  if (!q) return breeds;
  return breeds
    .filter((b) => normalize(b.name).includes(q))
    .sort((a, b) => {
      const aStarts = normalize(a.name).startsWith(q);
      const bStarts = normalize(b.name).startsWith(q);
      if (aStarts !== bStarts) return aStarts ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

// Searchable breed picker, used both at account setup and when editing the
// Dog Profile. Picking "Other / not listed" opens a short sub-form right
// here (custom name + flat-faced question) before calling onSelect, so both
// call sites only ever need to handle one onSelect(result) shape.
export default function BreedPicker({ visible, initialValue, onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [otherStep, setOtherStep] = useState(false);
  const [customBreedName, setCustomBreedName] = useState(initialValue?.customBreedName || '');
  const [isBrachycephalic, setIsBrachycephalic] = useState(!!initialValue?.isBrachycephalic);

  const matches = useMemo(() => filterAndSort(SORTED_BREEDS, query), [query]);
  const rows = useMemo(() => [...matches, OTHER_ROW], [matches]);

  function reset() {
    setQuery('');
    setOtherStep(false);
  }

  function handleClose() {
    reset();
    onClose?.();
  }

  function handlePickBreed(breed) {
    if (breed.id === 'other') {
      setOtherStep(true);
      return;
    }
    reset();
    onSelect({ breedId: breed.id, breedName: breed.name });
  }

  function confirmOther() {
    onSelect({
      breedId: 'other',
      breedName: OTHER_ROW.name,
      customBreedName: customBreedName.trim(),
      isBrachycephalic,
    });
    reset();
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose} transparent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {otherStep ? (
            <View style={styles.otherForm}>
              <Text style={styles.title}>Tell us about your dog</Text>
              <Text style={styles.fieldLabel}>Breed name (optional)</Text>
              <TextInput
                style={styles.input}
                value={customBreedName}
                onChangeText={setCustomBreedName}
                placeholder="e.g. mixed breed"
                placeholderTextColor={COLORS.muted}
              />
              <Text style={styles.fieldLabel}>Is your dog flat-faced, like a Pug or Bulldog?</Text>
              <View style={styles.chipRow}>
                {[{ label: 'Yes', value: true }, { label: 'No', value: false }].map((opt) => (
                  <Pressable
                    key={opt.label}
                    onPress={() => setIsBrachycephalic(opt.value)}
                    style={[styles.chip, isBrachycephalic === opt.value && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isBrachycephalic === opt.value }}
                  >
                    <Text style={[styles.chipText, isBrachycephalic === opt.value && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.otherActions}>
                <Pressable style={styles.ghostBtn} onPress={() => setOtherStep(false)} accessibilityRole="button">
                  <Text style={styles.ghostBtnText}>Back</Text>
                </Pressable>
                <Pressable style={styles.primaryBtn} onPress={confirmOther} accessibilityRole="button">
                  <Text style={styles.primaryBtnText}>Use this</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.header}>
                <Text style={styles.title}>Select a breed</Text>
                <Pressable onPress={handleClose} accessibilityRole="button" accessibilityLabel="Close">
                  <Text style={styles.closeGlyph}>✕</Text>
                </Pressable>
              </View>
              <TextInput
                style={styles.search}
                value={query}
                onChangeText={setQuery}
                placeholder="Search breeds…"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {query.trim() && matches.length === 0 ? (
                <Text style={styles.emptyState}>
                  No breeds match "{query}" — choose Other / not listed below.
                </Text>
              ) : null}
              <FlatList
                data={rows}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <Pressable
                    style={[styles.row, item.id === 'other' && styles.otherRow]}
                    onPress={() => handlePickBreed(item)}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.rowText, item.id === 'other' && styles.otherRowText]}>
                      {item.name}
                    </Text>
                  </Pressable>
                )}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(38,48,56,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
    minHeight: '60%',
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  closeGlyph: { color: COLORS.muted, fontSize: 18, fontWeight: '800' },
  search: {
    backgroundColor: COLORS.parchment,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.track,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.ink,
    marginBottom: 10,
  },
  emptyState: { color: COLORS.muted, fontSize: 13, marginBottom: 8 },
  row: { paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#EDE7DD' },
  rowText: { color: COLORS.ink, fontSize: 15 },
  otherRow: { backgroundColor: '#DDEAF3', borderRadius: 12, borderBottomWidth: 0, paddingHorizontal: 10, marginTop: 6 },
  otherRowText: { color: COLORS.blue, fontWeight: '800' },
  otherForm: { gap: 12 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  input: {
    backgroundColor: COLORS.parchment,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.track,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.ink,
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.track,
    backgroundColor: COLORS.parchment,
  },
  chipActive: { backgroundColor: COLORS.blue, borderColor: COLORS.blue },
  chipText: { color: COLORS.muted, fontSize: 14, fontWeight: '700' },
  chipTextActive: { color: COLORS.white },
  otherActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  ghostBtn: { flex: 1, borderRadius: 16, paddingVertical: 12, alignItems: 'center', backgroundColor: '#EFE9DF' },
  ghostBtnText: { color: COLORS.muted, fontWeight: '800' },
  primaryBtn: { flex: 1, borderRadius: 16, paddingVertical: 12, alignItems: 'center', backgroundColor: COLORS.blue },
  primaryBtnText: { color: COLORS.white, fontWeight: '800' },
});
