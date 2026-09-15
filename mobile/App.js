import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import LoginScreen from './src/screens/LoginScreen';
import LoadingScreen from './src/screens/LoadingScreen';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { RewardProvider } from './src/context/RewardContext';

// Flip to true once the team wants sign-in required before using the app.
const REQUIRE_AUTH = false;

function Gate() {
  const { user, initializing } = useAuth();

  if (initializing) {
    return <LoadingScreen />;
  }
  if (REQUIRE_AUTH && !user) {
    return <LoginScreen />;
  }
  return <AppNavigator />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RewardProvider>
          <Gate />
        </RewardProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
