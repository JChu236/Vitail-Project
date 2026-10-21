import { View, ActivityIndicator, StyleSheet } from 'react-native';
import VitailLogo from '../components/VitailLogo';
import { COLORS } from '../theme/colors';


export default function LoadingScreen() {
  return (
    <View style={styles.container}>
      <VitailLogo width={240} />
      <ActivityIndicator size="large" color={COLORS.primary} style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.parchment,
  },
  spinner: { marginTop: 32 },
});
