import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import LoginScreen from './src/screens/LoginScreen';
import LoadingScreen from './src/screens/LoadingScreen';
import DogSetupScreen from './src/screens/DogSetupScreen';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { WalkProvider } from './src/context/WalkContext';
import { PlaceVisitsProvider } from './src/context/PlaceVisitsContext';
import { RewardProvider } from './src/context/RewardContext';
import { DogProfileProvider } from './src/context/DogProfileContext';
import { SettingsProvider } from './src/context/SettingsContext';
import { UserProfileProvider } from './src/context/UserProfileContext';
import NotificationScheduler from './src/components/NotificationScheduler';
import ErrorBoundary from './src/components/ErrorBoundary';

function Gate() {
  const { user, initializing, profileLoading, needsDogSetup } = useAuth();

  if (initializing) {
    return <LoadingScreen />;
  }
  // Everyone signs in, or creates an account (agreeing to the Terms).
  if (!user) {
    return <LoginScreen />;
  }
  if (profileLoading) {
    return <LoadingScreen />;
  }

  const storageId = user.uid;

  // DogProfileProvider wraps both branches below — DogSetupScreen needs it
  // for the photo picker, and AppNavigator needs it for Home/Dog Profile.
  // UserProfileProvider holds the owner's own name and photo.
  return (
    <UserProfileProvider key={storageId} user={user}>
      <DogProfileProvider user={user}>
        {needsDogSetup ? (
          // Locked onboarding step: no tab bar, no way to skip until the
          // required dog details are saved (see DogSetupScreen).
          <DogSetupScreen />
        ) : (
          <WalkProvider key={storageId} storageId={storageId}>
            <RewardProvider storageId={storageId}>
              {/* Check-in timers start by themselves on any screen. */}
              <PlaceVisitsProvider>
                <NotificationScheduler />
                <AppNavigator />
              </PlaceVisitsProvider>
            </RewardProvider>
          </WalkProvider>
        )}
      </DogProfileProvider>
    </UserProfileProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      {/* A crash on any screen shows "Something went wrong" instead of a blank screen. */}
      <ErrorBoundary>
        <AuthProvider>
          <SettingsProvider>
            <Gate />
          </SettingsProvider>
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
