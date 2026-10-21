import { View, ActivityIndicator, StyleSheet } from 'react-native';

const COLORS = {
  parchment: '#F0EEE9',
  blue: '#0F4C81',
};

export default function LoadingScreen() {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={COLORS.blue} />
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
});
