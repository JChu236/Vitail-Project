import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveBreedTraits } from '../../services/walkGoal';
import { COLORS } from '../../theme/colors';

// The "Calculated" card on Dog profile: energy level, whether the breed is
// flat-faced (brachycephalic) and the size class, all worked out from the
// breed (or the weight, for "Other / not listed").
export default function DogCalculatedCard({ dog }) {
  const traits = useMemo(
    () =>
      resolveBreedTraits({
        breedId: dog.breedId,
        weightKg: dog.weightKg,
        isBrachycephalic: dog.breedId === 'other' ? dog.isBrachycephalic : undefined,
      }),
    [dog.breedId, dog.weightKg, dog.isBrachycephalic],
  );
  const energy = useMemo(() => {
    // Linear map of breeds.json's 1-5 rating onto the existing 0-1 score
    // scale (1->0, 3->0.5, 5->1), keeping the current label thresholds intact.
    const score = Math.min(Math.max((traits.energy - 1) / 4, 0.05), 1);
    const label = score >= 0.75 ? 'High' : score >= 0.45 ? 'Moderate' : 'Low';
    return { score, label };
  }, [traits.energy]);
  const brachycephalic = traits.brachycephalic;
  const sizeClass = traits.sizeClass;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Calculated</Text>
        <View style={styles.lockPill}>
          <Ionicons name="lock-closed" size={12} color={COLORS.muted} />
          <Text style={styles.lockPillText}>Auto</Text>
        </View>
      </View>

      <View style={styles.energyBlock}>
        <View style={styles.energyTop}>
          <Text style={styles.energyLabel}>Energy level</Text>
          <View style={[styles.energyBadge, energyBadgeStyle(energy.label)]}>
            <Text style={[styles.energyBadgeText, energyBadgeTextStyle(energy.label)]}>{energy.label}</Text>
          </View>
        </View>
        <View style={styles.energyTrack}>
          <View
            style={[
              styles.energyFill,
              { width: `${Math.round(energy.score * 100)}%`, backgroundColor: energyColor(energy.label) },
            ]}
          />
        </View>
        <Text style={styles.helperText}>Derived from breed.</Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.flagRow}>
        <View style={styles.flagCopy}>
          <Text style={styles.flagTitle}>Brachycephalic breed</Text>
          <Text style={styles.helperText}>Flat-faced breeds that overheat faster and need gentler walks.</Text>
        </View>
        <View style={[styles.flagChip, brachycephalic ? styles.flagChipYes : styles.flagChipNo]}>
          <Text style={[styles.flagChipText, brachycephalic ? styles.flagChipTextYes : styles.flagChipTextNo]}>
            {brachycephalic ? 'Yes' : 'No'}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.flagRow}>
        <View style={styles.flagCopy}>
          <Text style={styles.flagTitle}>Size class</Text>
          <Text style={styles.helperText}>Derived from breed (or weight, for Other).</Text>
        </View>
        <View style={[styles.flagChip, styles.flagChipNo]}>
          <Text style={[styles.flagChipText, styles.flagChipTextNo]}>
            {sizeClass.charAt(0).toUpperCase() + sizeClass.slice(1)}
          </Text>
        </View>
      </View>
    </View>
  );
}

function energyColor(label) {
  if (label === 'High') return COLORS.success;
  if (label === 'Moderate') return COLORS.secondary;
  return COLORS.copper;
}
function energyBadgeStyle(label) {
  if (label === 'High') return { backgroundColor: COLORS.successSoft };
  if (label === 'Moderate') return { backgroundColor: COLORS.secondarySoft };
  return { backgroundColor: COLORS.primarySoft };
}
function energyBadgeTextStyle(label) {
  if (label === 'High') return { color: COLORS.successText };
  if (label === 'Moderate') return { color: COLORS.secondary };
  return { color: COLORS.copper };
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 19,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  cardTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', flex: 1 },

  lockPill: {
    backgroundColor: COLORS.sand,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  lockPillText: { color: COLORS.muted, fontSize: 12, fontWeight: '800' },
  energyBlock: { gap: 9 },
  energyTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  energyLabel: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  energyBadge: { borderRadius: 14, paddingHorizontal: 11, paddingVertical: 5 },
  energyBadgeText: { fontSize: 12, fontWeight: '800' },
  energyTrack: { height: 10, borderRadius: 10, backgroundColor: COLORS.track, overflow: 'hidden' },
  energyFill: { height: '100%', borderRadius: 10 },
  helperText: { color: COLORS.muted, fontSize: 12 },

  divider: { height: 1, backgroundColor: COLORS.divider, marginVertical: 16 },

  flagRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flagCopy: { flex: 1, gap: 3 },
  flagTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  flagChip: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 7 },
  flagChipYes: { backgroundColor: COLORS.primarySoft },
  flagChipNo: { backgroundColor: COLORS.successSoft },
  flagChipText: { fontSize: 13, fontWeight: '800' },
  flagChipTextYes: { color: COLORS.copper },
  flagChipTextNo: { color: COLORS.successText },
});
