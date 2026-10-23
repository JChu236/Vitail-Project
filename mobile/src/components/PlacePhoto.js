import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

// A cafe's or reward's photo (its `imageUrl` in Firestore), or a placeholder
// tile with an icon until one is set, or if it fails to load.
export default function PlacePhoto({ uri, icon = 'cafe-outline', label, style, iconSize = 28 }) {
  const [failed, setFailed] = useState(false);
  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        style={[styles.base, style]}
        resizeMode="cover"
        onError={() => setFailed(true)}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View
      style={[styles.base, styles.placeholder, style]}
      accessibilityLabel={label ? `${label}: no photo yet` : undefined}
    >
      <Ionicons name={icon} size={iconSize} color={COLORS.primary} />
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: COLORS.primarySoft, overflow: 'hidden' },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  label: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
});
