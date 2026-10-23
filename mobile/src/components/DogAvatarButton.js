import { Image, Pressable, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useDogProfile } from '../context/DogProfileContext';
import { COLORS } from '../theme/colors';

// The classic "no profile picture" placeholder — a grey circle with a generic
// head-and-shoulders silhouette, shown until the dog's photo is set.
export const DEFAULT_AVATAR_BG = COLORS.placeholder;
export function DefaultAvatarIcon({ size }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={9} r={4.2} fill={COLORS.placeholderIcon} />
      <Path d="M4 21c0-4.418 3.582-8 8-8s8 3.582 8 8" fill={COLORS.placeholderIcon} />
    </Svg>
  );
}

// Dog photo button shown at the top right of each screen; opens the dog profile.
export default function DogAvatarButton({ size = 56, style }) {
  const navigation = useNavigation();
  const { photoUri } = useDogProfile();

  return (
    <Pressable
      style={({ pressed }) => [
        styles.avatar,
        { width: size, height: size, borderRadius: size * 0.375 },
        !photoUri && styles.avatarPlaceholder,
        pressed && styles.pressed,
        style,
      ]}
      onPress={() => navigation.navigate('DogProfile')}
      accessibilityRole="button"
      accessibilityLabel="Open dog profile"
    >
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.avatarImage} />
      ) : (
        <DefaultAvatarIcon size={size * 0.53} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatar: {
    marginLeft: 12,
    backgroundColor: COLORS.tan,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '3deg' }],
    overflow: 'hidden',
  },
  avatarPlaceholder: { backgroundColor: DEFAULT_AVATAR_BG },
  avatarImage: { width: '100%', height: '100%' },
  pressed: { opacity: 0.85 },
});
