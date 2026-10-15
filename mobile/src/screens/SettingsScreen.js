import { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import DogAvatarButton from '../components/DogAvatarButton';

const COLORS = {
  parchment: '#F0EEE9',
  blue: '#0F4C81',
  copper: '#CD533B',
  moss: '#8EA604',
  ink: '#263238',
  muted: '#687078',
  card: '#FFFCF7',
  track: '#DDD9D0',
  white: '#FFFFFF',
};

const PREFS_KEY = 'settings:prefs';
const DEFAULT_PREFS = { notifications: true, walkReminders: true, useMiles: false };

// vitail.online is currently a single landing page — no separate subpages exist yet.
// When the team adds real /help, /privacy, /about pages, just update these URLs.
const LINKS = {
  help: 'https://vitail.online/',
  privacy: 'https://vitail.online/',
  about: 'https://vitail.online/',
};

function ToggleRow({ icon, label, value, onValueChange }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowIcon}>{icon}</Text>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: COLORS.track, true: COLORS.blue }}
        thumbColor={COLORS.white}
      />
    </View>
  );
}

function LinkRow({ icon, label, onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={styles.rowIcon}>{icon}</Text>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

export default function SettingsScreen({ navigation }) {
  const { user, signOut } = useAuth();
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(PREFS_KEY);
        if (raw) setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(raw) });
      } catch (err) {
        // If reading fails, we just keep the defaults.
      }
    })();
  }, []);

  const updatePref = (key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const displayName = user?.displayName || 'Guest';
  const email = user?.email || 'Not signed in';
  const initial = displayName.charAt(0).toUpperCase();

  const openLink = (url) => {
    Linking.openURL(url).catch(() => {});
  };

  const doLogout = async () => {
    try {
      await signOut();
    } catch (err) {
      // signOut surfaces its own errors through the auth context.
    }
  };

  const confirmLogout = () => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('Are you sure you want to log out?')) {
        doLogout();
      }
      return;
    }
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: doLogout },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <DogAvatarButton />
        </View>

        <View style={styles.accountCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.accountCopy}>
            <Text style={styles.accountName}>{displayName}</Text>
            <Text style={styles.accountEmail}>{email}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.editButton, pressed && styles.rowPressed]}
            onPress={() => navigation.navigate('Dog Profile')}
            accessibilityRole="button"
          >
            <Text style={styles.editButtonText}>Edit</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>PREFERENCES</Text>
        <View style={styles.card}>
          <ToggleRow icon="🔔" label="Push notifications" value={prefs.notifications} onValueChange={(v) => updatePref('notifications', v)} />
          <View style={styles.divider} />
          <ToggleRow icon="⏰" label="Walk reminders" value={prefs.walkReminders} onValueChange={(v) => updatePref('walkReminders', v)} />
          <View style={styles.divider} />
          <ToggleRow icon="📏" label="Show distance in miles" value={prefs.useMiles} onValueChange={(v) => updatePref('useMiles', v)} />
        </View>

        <Text style={styles.sectionLabel}>SUPPORT</Text>
        <View style={styles.card}>
          <LinkRow icon="❓" label="Help & FAQ" onPress={() => openLink(LINKS.help)} />
          <View style={styles.divider} />
          <LinkRow icon="🔒" label="Privacy policy" onPress={() => openLink(LINKS.privacy)} />
          <View style={styles.divider} />
          <LinkRow icon="🐾" label="About Vitail" onPress={() => openLink(LINKS.about)} />
        </View>

        <Pressable
          style={({ pressed }) => [styles.logoutButton, pressed && styles.logoutButtonPressed]}
          onPress={confirmLogout}
          accessibilityRole="button"
        >
          <Text style={styles.logoutText}>Log Out</Text>
        </Pressable>

        <Text style={styles.version}>Vitail v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 20, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  title: { flex: 1, color: COLORS.ink, fontSize: 28, fontWeight: '800' },

  accountCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card,
    borderRadius: 22, padding: 16,
    shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3,
  },
  avatar: {
    width: 56, height: 56, borderRadius: 20, backgroundColor: COLORS.blue,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: COLORS.white, fontSize: 24, fontWeight: '800' },
  accountCopy: { flex: 1, marginLeft: 14 },
  accountName: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  accountEmail: { color: COLORS.muted, fontSize: 13, marginTop: 2 },
  editButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: '#E7EEF4' },
  editButtonText: { color: COLORS.blue, fontSize: 13, fontWeight: '800' },

  sectionLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginTop: 8, marginLeft: 4 },
  card: {
    backgroundColor: COLORS.card, borderRadius: 22, paddingHorizontal: 16,
    shadowColor: '#51483C', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15 },
  rowPressed: { opacity: 0.6 },
  rowIcon: { fontSize: 18, width: 30 },
  rowLabel: { flex: 1, color: COLORS.ink, fontSize: 15, fontWeight: '600' },
  chevron: { color: COLORS.muted, fontSize: 26, fontWeight: '400' },
  divider: { height: 1, backgroundColor: '#EDE8DF', marginLeft: 30 },

  logoutButton: {
    marginTop: 10, minHeight: 54, borderRadius: 18, backgroundColor: '#F7E4DE',
    alignItems: 'center', justifyContent: 'center',
  },
  logoutButtonPressed: { opacity: 0.8 },
  logoutText: { color: COLORS.copper, fontSize: 16, fontWeight: '800' },

  version: { color: COLORS.muted, fontSize: 12, textAlign: 'center', marginTop: 6 },
});
