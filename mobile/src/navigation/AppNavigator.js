import { useEffect, useRef } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { useWalk } from '../context/WalkContext';

import MainScreen from '../screens/MainScreen';
import MapScreen from '../screens/MapScreen';
import DogProfileScreen from '../screens/DogProfileScreen';
import PointsHistoryScreen from '../screens/PointsHistoryScreen';
import SettingsScreen from '../screens/SettingsScreen';
import RewardClaimScreen from '../screens/RewardClaimScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import DeleteAccountScreen from '../screens/DeleteAccountScreen';
import WalkDetailsScreen from '../screens/WalkDetailsScreen';
import CheckInsScreen from '../screens/CheckInsScreen';
import CheckInFormScreen from '../screens/CheckInFormScreen';
import CafeScreen from '../screens/CafeScreen';
import PlaceScreen from '../screens/PlaceScreen';
import WalkthroughScreen from '../screens/WalkthroughScreen';
import LegalScreen from '../screens/LegalScreen';
import HelpScreen from '../screens/HelpScreen';
import useWalkthroughDue from '../hooks/useWalkthrough';

const Tab = createBottomTabNavigator();
const RootStack = createNativeStackNavigator();

// Filled icon for the selected tab, outline for the rest.
const TAB_ICONS = {
  Home: ['home', 'home-outline'],
  Map: ['map', 'map-outline'],
  'Points History': ['time', 'time-outline'],
  Settings: ['settings', 'settings-outline'],
};

function Tabs() {
  // Sit above the iPhone home indicator / Android gesture bar instead of under it.
  const { bottom } = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.inactive,
        // Labels under the icons on every device (tablets/web would otherwise put them beside).
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          backgroundColor: COLORS.parchment,
          borderTopColor: COLORS.border,
          // The library's 28px icon box + label need ~53px; add the device's bottom inset on top.
          height: 68 + bottom,
          paddingTop: 7,
          paddingBottom: 8 + bottom,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color, focused }) => {
          const [filled, outline] = TAB_ICONS[route.name] || [];
          return filled ? <Ionicons name={focused ? filled : outline} size={24} color={color} /> : null;
        },
      })}
    >
      <Tab.Screen name="Home" component={MainScreen} />
      <Tab.Screen name="Map" component={MapScreen} />
      <Tab.Screen name="Points History" component={PointsHistoryScreen} options={{ tabBarLabel: 'History' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
      {/* Hidden, and takes no space, so the four visible tabs spread evenly across the bar. */}
      <Tab.Screen
        name="Rewards"
        component={RewardClaimScreen}
        options={{ tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
      />
    </Tab.Navigator>
  );
}

const navigationRef = createNavigationContainerRef();

// A walk ended automatically (vehicle speed) shows its message on the Map tab,
// so open that tab wherever the user is, including when the app reopens.
function useShowAutoEndedWalk() {
  const { endedWalk } = useWalk();
  const shown = useRef(null);
  useEffect(() => {
    if (endedWalk?.reason !== 'too-fast' || shown.current === endedWalk.at) return;
    const open = () => {
      if (!navigationRef.isReady()) return false;
      shown.current = endedWalk.at;
      navigationRef.navigate('Main', { screen: 'Map' });
      return true;
    };
    if (open()) return undefined;
    const timer = setInterval(() => { if (open()) clearInterval(timer); }, 200);
    return () => clearInterval(timer);
  }, [endedWalk]);
}

// The app tour, once, the first time the app opens after signing up.
function useShowWalkthrough() {
  const due = useWalkthroughDue();
  const shown = useRef(false);
  useEffect(() => {
    if (!due || shown.current) return undefined;
    const open = () => {
      if (!navigationRef.isReady()) return false;
      shown.current = true;
      navigationRef.navigate('Walkthrough');
      return true;
    };
    if (open()) return undefined;
    const timer = setInterval(() => { if (open()) clearInterval(timer); }, 200);
    return () => clearInterval(timer);
  }, [due]);
}

export default function AppNavigator() {
  useShowAutoEndedWalk();
  useShowWalkthrough();
  return (
    <NavigationContainer ref={navigationRef}>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        <RootStack.Screen name="Main" component={Tabs} />
        <RootStack.Screen name="WalkDetails" component={WalkDetailsScreen} />
        <RootStack.Screen name="CheckIns" component={CheckInsScreen} />
        <RootStack.Screen name="CheckInForm" component={CheckInFormScreen} />
        <RootStack.Screen name="Cafe" component={CafeScreen} />
        <RootStack.Screen name="Place" component={PlaceScreen} />
        <RootStack.Screen name="Legal" component={LegalScreen} />
        <RootStack.Screen name="Help" component={HelpScreen} />
        <RootStack.Screen name="Walkthrough" component={WalkthroughScreen} options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <RootStack.Screen
          name="DogProfile"
          component={DogProfileScreen}
          options={{ presentation: 'modal' }}
        />
        <RootStack.Screen
          name="EditProfile"
          component={EditProfileScreen}
          options={{ presentation: 'modal' }}
        />
        <RootStack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ presentation: 'modal' }} />
        <RootStack.Screen name="DeleteAccount" component={DeleteAccountScreen} options={{ presentation: 'modal' }} />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
