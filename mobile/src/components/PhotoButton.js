import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

// A round photo you tap to change: the dog's (Dog setup, Dog profile) or your
// own (Edit profile). Shows `placeholder` until there's a photo, with a small
// badge: a camera ('camera') or a plus ('add').
//  size  'large' (140, profile pages) or 'small' (100, dog setup)
export default function PhotoButton({
  uri,
  placeholder,
  placeholderColor,
  badge = 'add',
  size = 'large',
  onPress,
  accessibilityLabel,
}) {
  const s = size === 'small' ? small : large;
  return (
    <Pressable style={s.wrap} onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      {uri ? (
        <Image source={{ uri }} style={s.photo} />
      ) : (
        <View style={[s.photo, styles.placeholder, { backgroundColor: placeholderColor }]}>{placeholder}</View>
      )}
      <View style={[styles.badge, s.badge]}>
        {badge === 'camera' ? (
          <Ionicons name="camera" size={20} color={COLORS.white} />
        ) : (
          <Text style={[styles.plus, s.plus]}>＋</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    backgroundColor: COLORS.primary,
    borderColor: COLORS.parchment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { color: COLORS.white, fontWeight: '800' },
});

const large = StyleSheet.create({
  wrap: { width: 140, height: 140, marginBottom: 12 },
  photo: { width: 140, height: 140, borderRadius: 70, borderWidth: 4, borderColor: COLORS.card },
  badge: { right: 2, bottom: 2, width: 40, height: 40, borderRadius: 20, borderWidth: 3 },
  plus: { fontSize: 22, lineHeight: 24 },
});

const small = StyleSheet.create({
  wrap: { width: 100, height: 100, alignSelf: 'center', marginBottom: 8 },
  photo: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: COLORS.card },
  badge: { right: 0, bottom: 0, width: 30, height: 30, borderRadius: 15, borderWidth: 2 },
  plus: { fontSize: 16, lineHeight: 18 },
});
