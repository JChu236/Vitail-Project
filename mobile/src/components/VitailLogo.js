import { Image } from 'react-native';

// The Vitail logo ("Leash V"). 'lockup' is the round mark with "vitail" and the
// WALK TOGETHER catch line; 'mark' is the round mark on its own.
const LOGOS = {
  lockup: { source: require('../../assets/brand/logo-lockup.png'), aspect: 1140 / 449 },
  mark: { source: require('../../assets/brand/logo-mark.png'), aspect: 1 },
};

export default function VitailLogo({ variant = 'lockup', width = 240, style }) {
  const logo = LOGOS[variant];
  return (
    <Image
      source={logo.source}
      style={[{ width, height: width / logo.aspect }, style]}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Vitail, walk together"
    />
  );
}
