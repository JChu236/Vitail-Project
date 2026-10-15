import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text } from 'react-native';

import MainScreen from '../screens/MainScreen';
import MapScreen from '../screens/MapScreen';
import DogProfileScreen from '../screens/DogProfileScreen';
import PointsHistoryScreen from '../screens/PointsHistoryScreen';
import SettingsScreen from '../screens/SettingsScreen';
import RewardClaimScreen from '../screens/RewardClaimScreen';
import EditProfileScreen from '../screens/EditProfileScreen';

const Tab = createBottomTabNavigator();
const RootStack = createNativeStackNavigator();

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#0F4C81',
        tabBarInactiveTintColor: '#8B8A86',
        tabBarStyle: {
          backgroundColor: '#FFFCF7',
          borderTopColor: '#E2DED5',
          height: 68,
          paddingTop: 7,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color }) => {
          const icons = { Home: '⌂', Map: '◇', 'Points History': '▤', Settings: '⚙' };
          return <Text style={{ color, fontSize: 21, lineHeight: 23 }}>{icons[route.name]}</Text>;
        },
      })}
    >
      <Tab.Screen name="Home" component={MainScreen} />
      <Tab.Screen name="Map" component={MapScreen} />
      <Tab.Screen name="Points History" component={PointsHistoryScreen} options={{ tabBarLabel: 'History' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
      <Tab.Screen name="Rewards" component={RewardClaimScreen} options={{ tabBarButton: () => null }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        <RootStack.Screen name="Main" component={Tabs} />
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
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
