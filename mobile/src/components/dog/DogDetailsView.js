import { StyleSheet, Text, View } from 'react-native';
import { formatDogAge } from '../../services/dogAge';
import { fromIsoDate } from '../../services/historyCalendar';
import { formatMicrochip, microchipStatusLabel } from '../../services/microchip';
import { COLORS } from '../../theme/colors';

// The dog's details as shown on Dog profile (not editing): name, breed,
// birthday, age, weight, and the microchip with its review status.
export default function DogDetailsView({ dog, microchip }) {
  return (
    <View style={styles.rows}>
      <Row label="Name" value={dog.name} />
      <Row
        label="Breed"
        value={dog.breedId === 'other' ? dog.customBreedName || 'Other / not listed' : dog.breedName}
      />
      <Row label="Birthday" value={dog.birthday ? fromIsoDate(dog.birthday) : 'Not set'} />
      <Row label="Age" value={formatDogAge(dog.ageMonths)} />
      <Row label="Weight" value={`${dog.weightKg} kg`} />
      <View style={styles.row}>
        <Text style={styles.rowLabel}>Microchip</Text>
        <View style={styles.chipValue}>
          <Text style={styles.rowValue}>{microchip.number ? formatMicrochip(microchip.number) : 'Not added'}</Text>
          {microchip.status !== 'none' && microchip.status !== 'loading' ? (
            <Text style={[styles.chipStatus, chipStatusStyle(microchip.status)]}>
              {microchipStatusLabel(microchip.status)}
            </Text>
          ) : null}
        </View>
      </View>
      {microchip.status === 'rejected' && microchip.reviewNote ? (
        <Text style={styles.errorText}>Note: {microchip.reviewNote}</Text>
      ) : null}
      {microchip.status === 'none' || microchip.status === 'rejected' ? (
        <Text style={styles.chipHint}>Add or update your dog's microchip ID to unlock rewards.</Text>
      ) : null}
    </View>
  );
}

function Row({ label, value, last }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function chipStatusStyle(status) {
  if (status === 'verified') return { color: COLORS.successText, backgroundColor: COLORS.successSoft };
  if (status === 'rejected') return { color: COLORS.copper, backgroundColor: COLORS.primarySoft };
  return { color: COLORS.secondary, backgroundColor: COLORS.secondarySoft };
}

const styles = StyleSheet.create({
  errorText: { color: COLORS.copper, fontSize: 12, fontWeight: '700' },
  chipValue: { alignItems: 'flex-end', gap: 4, flexShrink: 1, marginLeft: 12 },
  chipStatus: {
    fontSize: 11,
    fontWeight: '800',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  chipHint: { color: COLORS.muted, fontSize: 12, paddingBottom: 6 },
  rows: {},
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  rowLabel: { color: COLORS.muted, fontSize: 14 },
  rowValue: { color: COLORS.ink, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12 },
});
