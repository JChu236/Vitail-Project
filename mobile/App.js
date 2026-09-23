import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import LoginScreen from './src/screens/LoginScreen';
import LoadingScreen from './src/screens/LoadingScreen';
import DogSetupScreen from './src/screens/DogSetupScreen';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { WalkProvider } from './src/context/WalkContext';

// Flip to true once the team wants sign-in required before using the app.
const REQUIRE_AUTH = false;

function Gate() {
  const { user, initializing, profileLoading, needsDogSetup } = useAuth();

  if (initializing) {
    return <LoadingScreen />;
  }
  if (REQUIRE_AUTH && !user) {
    return <LoginScreen />;
  }
  if (user) {
    if (profileLoading) {
      return <LoadingScreen />;
    }
    if (needsDogSetup) {
      // Locked onboarding step: no tab bar, no way to skip until the
      // required dog details are saved (see DogSetupScreen).
      return <DogSetupScreen />;
    }
  }
  return <WalkProvider key={user?.uid || 'guest'} storageId={user?.uid || 'guest'}><AppNavigator /></WalkProvider>;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
