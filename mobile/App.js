import { SafeAreaProvider } from "react-native-safe-area-context";
import AppNavigator from "./src/navigation/AppNavigator";
import LoginScreen from "./src/screens/LoginScreen";
import LoadingScreen from "./src/screens/LoadingScreen";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { WalkProvider } from "./src/context/WalkContext";
import { RewardProvider } from "./src/context/RewardContext";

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
  return (
    <WalkProvider key={user?.uid || "guest"} storageId={user?.uid || "guest"}>
      <RewardProvider>
        <AppNavigator />
      </RewardProvider>
    </WalkProvider>
  );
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
