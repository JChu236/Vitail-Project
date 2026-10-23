import { useState } from 'react';
import {
  Alert,
  Image,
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
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useUserProfile } from '../context/UserProfileContext';
import DateTimePicker from '@react-native-community/datetimepicker';
import { HOT_DAY_MAX_C, NOTIFICATIONS_SUPPORTED } from '../services/notifications';
import DogAvatarButton from '../components/DogAvatarButton';
import VitailLogo from '../components/VitailLogo';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { CLIENT } from '../config/client';
import { openLink } from '../services/links';

function formatTime(hour, minute) {
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// vitail.online is currently a single landing page — no separate subpages exist yet.
// When the team adds real /help, /privacy, /about pages, just update these URLs.
const LINKS = {
  about: CLIENT.website,
};

// Outline icon at the start of each settings row.
function RowIcon({ name }) {
  return (
    <View style={styles.rowIcon}>
      <Ionicons name={name} size={20} color={COLORS.primary} />
    </View>
  );
}

function ToggleRow({ icon, label, caption, value, onValueChange, disabled = false }) {
  return (
    <View style={[styles.row, disabled && styles.rowDisabled]}>
      <RowIcon name={icon} />
      <View style={styles.rowCopy}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {caption ? <Text style={styles.rowCaption}>{caption}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: COLORS.track, true: COLORS.primary }}
        thumbColor={COLORS.white}
      />
    </View>
  );
}

// iOS shows a compact time pill that opens the native picker in place; Android
// opens its clock dialog when the row is tapped. (Reminders can't be on on web.)
function TimeRow({ label, hour, minute, onChange }) {
  const [androidOpen, setAndroidOpen] = useState(false);
  const value = new Date(2000, 0, 1, hour, minute);

  const handleChange = (event, date) => {
    setAndroidOpen(false);
    onChange(date.getHours(), date.getMinutes());
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'android' && styles.rowPressed]}
      onPress={() => Platform.OS === 'android' && setAndroidOpen(true)}
      disabled={Platform.OS !== 'android'}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${formatTime(hour, minute)}`}
    >
      <RowIcon name="time-outline" />
      <Text style={styles.rowLabel}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={value}
          mode="time"
          display="compact"
          onValueChange={handleChange}
          accentColor={COLORS.primary}
        />
      ) : (
        <Text style={styles.timeValue}>{formatTime(hour, minute)}</Text>
      )}
      {androidOpen ? (
        <DateTimePicker
          value={value}
          mode="time"
          onValueChange={handleChange}
          onDismiss={() => setAndroidOpen(false)}
        />
      ) : null}
    </Pressable>
  );
}

function LinkRow({ icon, label, onPress, danger = false }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <RowIcon name={icon} />
      <Text style={[styles.rowLabel, danger && styles.rowLabelDanger]}>{label}</Text>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

export default function SettingsScreen({ navigation }) {
  const { user, signOut } = useAuth();
  const { name, photoUri } = useUserProfile();
  const {
    prefs,
    setNotifications,
    setWalkReminders,
    setStreakAlerts,
    setHeatWarnings,
    setReminderTime,
    setStreakTime,
  } = useSettings();

  const showMessage = (title, message) => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
      return;
    }
    Alert.alert(title, message, [
      { text: 'Not now', style: 'cancel' },
      // If the phone can't open its settings there's nothing more to do; the message already says where to go.
      { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
    ]);
  };

  const toggleNotifications = async (enabled) => {
    const ok = await setNotifications(enabled);
    if (ok) return;
    if (!NOTIFICATIONS_SUPPORTED) {
      showMessage('Not available', 'Notifications are only available in the Vitail mobile app.');
    } else {
      showMessage(
        'Notifications are off',
        'To get walk reminders, allow notifications for Vitail in your phone settings.',
      );
    }
  };

  const toggleHeatWarnings = async (enabled) => {
    const ok = await setHeatWarnings(enabled);
    if (!ok) {
      showMessage(
        'Location is off',
        'Heat warnings use your location to check the local forecast. Allow location for Vitail in your phone settings.',
      );
    }
  };

  const displayName = name || 'You';
  const email = user.email || '';
  const initial = displayName.charAt(0).toUpperCase();

  const doLogout = async () => {
    try {
      await signOut();
    } catch {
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

        <Pressable
          style={({ pressed }) => [styles.accountCard, pressed && styles.rowPressed]}
          onPress={() => navigation.navigate('EditProfile')}
          accessibilityRole="button"
          accessibilityLabel="Edit your profile"
        >
          <View style={styles.avatar}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{initial}</Text>
            )}
          </View>
          <View style={styles.accountCopy}>
            <Text style={styles.accountName}>{displayName}</Text>
            <Text style={styles.accountEmail}>{email}</Text>
          </View>
          <View style={styles.editButton}>
            <Text style={styles.editButtonText}>Edit</Text>
          </View>
        </Pressable>

        <Text style={styles.sectionLabel}>PREFERENCES</Text>
        <View style={styles.card}>
          <ToggleRow
            icon="notifications-outline"
            label="Push notifications"
            value={prefs.notifications}
            onValueChange={toggleNotifications}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="alarm-outline"
            label="Walk reminders"
            caption={prefs.notifications ? "Daily, if you haven't walked yet" : 'Turn on push notifications first'}
            value={prefs.walkReminders}
            onValueChange={setWalkReminders}
            disabled={!prefs.notifications}
          />
          {prefs.notifications && prefs.walkReminders ? (
            <>
              <View style={styles.divider} />
              <TimeRow
                label="Reminder time"
                hour={prefs.reminderHour}
                minute={prefs.reminderMinute}
                onChange={setReminderTime}
              />
            </>
          ) : null}
          <View style={styles.divider} />
          <ToggleRow
            icon="flame-outline"
            label="Streak alerts"
            caption={
              prefs.notifications ? 'A reminder to walk so you keep your streak' : 'Turn on push notifications first'
            }
            value={prefs.streakAlerts}
            onValueChange={setStreakAlerts}
            disabled={!prefs.notifications}
          />
          {prefs.notifications && prefs.streakAlerts ? (
            <>
              <View style={styles.divider} />
              <TimeRow
                label="Streak alert time"
                hour={prefs.streakHour}
                minute={prefs.streakMinute}
                onChange={setStreakTime}
              />
            </>
          ) : null}
          <View style={styles.divider} />
          <ToggleRow
            icon="thermometer-outline"
            label="Heat warnings"
            caption={
              prefs.notifications
                ? `If it's forecast to be ${HOT_DAY_MAX_C}°C or more`
                : 'Turn on push notifications first'
            }
            value={prefs.heatWarnings}
            onValueChange={toggleHeatWarnings}
            disabled={!prefs.notifications}
          />
        </View>

        <Text style={styles.sectionLabel}>SUPPORT</Text>
        <View style={styles.card}>
          <LinkRow icon="map-outline" label="App tour" onPress={() => navigation.navigate('Walkthrough')} />
          <View style={styles.divider} />
          <LinkRow icon="help-circle-outline" label="Help & FAQ" onPress={() => navigation.navigate('Help')} />
          <View style={styles.divider} />
          <LinkRow
            icon="document-text-outline"
            label="Terms and conditions"
            onPress={() => navigation.navigate('Legal', { doc: 'terms' })}
          />
          <View style={styles.divider} />
          <LinkRow
            icon="lock-closed-outline"
            label="Privacy policy"
            onPress={() => navigation.navigate('Legal', { doc: 'privacy' })}
          />
          <View style={styles.divider} />
          <LinkRow icon="paw-outline" label="About Vitail" onPress={() => openLink(LINKS.about)} />
        </View>

        <Text style={styles.sectionLabel}>ACCOUNT</Text>
        <View style={styles.card}>
          <LinkRow icon="key-outline" label="Change password" onPress={() => navigation.navigate('ChangePassword')} />
          <View style={styles.divider} />
          <LinkRow
            icon="trash-outline"
            label="Delete account"
            danger
            onPress={() => navigation.navigate('DeleteAccount')}
          />
        </View>

        <Pressable
          style={({ pressed }) => [styles.logoutButton, pressed && styles.logoutButtonPressed]}
          onPress={confirmLogout}
          accessibilityRole="button"
        >
          <Text style={styles.logoutText}>Log Out</Text>
        </Pressable>

        <View style={styles.footer}>
          <VitailLogo width={140} />
          <Text style={styles.version}>Version 1.0.0</Text>
        </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 16,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: { color: COLORS.white, fontSize: 24, fontWeight: '800' },
  avatarImage: { width: '100%', height: '100%' },
  accountCopy: { flex: 1, marginLeft: 14 },
  accountName: { color: COLORS.ink, fontSize: 18, fontWeight: '800' },
  accountEmail: { color: COLORS.muted, fontSize: 13, marginTop: 2 },
  editButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: COLORS.primarySoft },
  editButtonText: { color: COLORS.primary, fontSize: 13, fontWeight: '800' },

  sectionLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    paddingHorizontal: 16,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15 },
  rowPressed: { opacity: 0.6 },
  rowIcon: { width: 30 },
  rowDisabled: { opacity: 0.45 },
  rowCopy: { flex: 1, marginRight: 10 },
  toggleLabel: { color: COLORS.ink, fontSize: 15, fontWeight: '600' },
  rowLabel: { flex: 1, color: COLORS.ink, fontSize: 15, fontWeight: '600' },
  rowLabelDanger: { color: COLORS.primary },
  rowCaption: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  timeValue: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  chevron: { color: COLORS.muted, fontSize: 26, fontWeight: '400' },
  divider: { height: 1, backgroundColor: COLORS.divider, marginLeft: 30 },

  logoutButton: {
    marginTop: 10,
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutButtonPressed: { opacity: 0.8 },
  logoutText: { color: COLORS.copper, fontSize: 16, fontWeight: '800' },

  footer: { alignItems: 'center', marginTop: 14, gap: 8 },
  version: { color: COLORS.muted, fontSize: 12, textAlign: 'center' },
});
