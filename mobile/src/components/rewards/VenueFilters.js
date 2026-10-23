import { Pressable, StyleSheet, Text, View } from 'react-native';
import RangeSlider from '../RangeSlider';
import { DISTANCE_MAX_KM, NO_VENUE_FILTERS, venueFiltersActive } from '../../services/cafes';
import { COLORS } from '../../theme/colors';

// The venue filters (opened from the funnel beside "Nearby Venues"): type,
// open now, and a distance range. `onChange(change)` gets the changed fields.
export default function VenueFilters({ filters, onChange, hasLocation }) {
  const filtering = venueFiltersActive(filters);
  return (
    <View style={styles.filterPanel}>
      <View style={styles.filterChips}>
        {[
          ['all', 'All'],
          ['restaurant', 'Restaurants'],
          ['cafe', 'Cafes'],
        ].map(([type, label]) => (
          <Pressable
            key={type}
            onPress={() => onChange({ type })}
            accessibilityRole="button"
            accessibilityState={{ selected: filters.type === type }}
            style={({ pressed }) => [styles.chip, filters.type === type && styles.chipOn, pressed && styles.pressed]}
          >
            <Text style={[styles.chipText, filters.type === type && styles.chipTextOn]}>{label}</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => onChange({ openOnly: !filters.openOnly })}
          accessibilityRole="switch"
          accessibilityState={{ checked: filters.openOnly }}
          style={({ pressed }) => [styles.chip, filters.openOnly && styles.chipOn, pressed && styles.pressed]}
        >
          <Text style={[styles.chipText, filters.openOnly && styles.chipTextOn]}>Open now</Text>
        </Pressable>
      </View>
      <View style={styles.distanceFilter}>
        <RangeSlider
          min={0}
          max={DISTANCE_MAX_KM}
          step={0.5}
          unit="km"
          label="Distance"
          low={filters.minKm}
          high={filters.maxKm}
          onChange={(minKm, maxKm) => onChange({ minKm, maxKm })}
        />
        <Text style={styles.distanceHint}>
          {!hasLocation
            ? 'Distance needs your location.'
            : filters.maxKm >= DISTANCE_MAX_KM
              ? `At ${DISTANCE_MAX_KM} km this includes anything further.`
              : ' '}
        </Text>
        {filtering ? (
          <Pressable onPress={() => onChange(NO_VENUE_FILTERS)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.clearFilters}>Clear filters</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  pressed: {
    opacity: 0.8,
  },
});
