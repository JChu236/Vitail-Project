import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
<<<<<<< HEAD
=======
import { Text } from 'react-native';
>>>>>>> 54b0383 (update homepage)

import MainScreen from '../screens/MainScreen';
import MapScreen from '../screens/MapScreen';
import DogProfileScreen from '../screens/DogProfileScreen';
import SettingsScreen from '../screens/SettingsScreen';

const Tab = createBottomTabNavigator();

export default function AppNavigator() {
  return (
    <NavigationContainer>
<<<<<<< HEAD
      <Tab.Navigator>
        <Tab.Screen name="Main" component={MainScreen} />
        <Tab.Screen name="Map" component={MapScreen} />
        <Tab.Screen name="Dog Profile" component={DogProfileScreen} />
=======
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
            const icons = { Home: '⌂', Map: '◇', 'Dog Profile': '🐾', Settings: '⚙' };
            return <Text style={{ color, fontSize: 21, lineHeight: 23 }}>{icons[route.name]}</Text>;
          },
        })}
      >
        <Tab.Screen name="Home" component={MainScreen} />
        <Tab.Screen name="Map" component={MapScreen} />
        <Tab.Screen name="Dog Profile" component={DogProfileScreen} options={{ tabBarLabel: 'Dog' }} />
>>>>>>> 54b0383 (update homepage)
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
