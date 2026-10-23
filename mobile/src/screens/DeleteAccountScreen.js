import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';
import { accountStyles } from '../theme/accountStyles';
import CloseButton from '../components/CloseButton';
import { FormError, formStyles } from '../components/FormField';

const LOST = [
  'All your walks and your streak',
  'Your points balance, goal and streak bonuses',
  'Your reward claims, including ones not yet collected',
  "Your profile, your dog's details and photos",
];

// Asks "are you sure?" one last time. Resolves true only if the user confirms.
function confirmDelete() {
  const message = "This permanently deletes your Vitail account and all its data. It can't be undone.";
  if (Platform.OS === 'web')
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`Delete your account?\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(
      'Delete your account?',
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Delete forever', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export default function DeleteAccountScreen({ navigation }) {
  const { user, verifyPassword, deleteAccount } = useAuth();
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);

  async function remove() {
    if (!password) return setError("Please enter your password to confirm it's you.");
    setError(null);
    setDeleting(true);
    // Check the password first, so the final "are you sure?" only appears for the real owner.
    try {
      await verifyPassword(password);
    } catch (err) {
      setError(err.message);
      setDeleting(false);
      return;
    }
    if (!(await confirmDelete())) {
      setDeleting(false);
      return;
    }
    try {
      // On success the user is signed out and the app returns to the start.
      await deleteAccount(password);
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <CloseButton
            onPress={() => navigation.goBack()}
            accessibilityLabel="Close delete account"
            disabled={deleting}
          />
          <Text style={styles.title}>Delete account</Text>
          <Text style={styles.subtitle}>{user?.email}</Text>

          <View style={styles.warning} accessibilityRole="alert">
            <View style={styles.warningHeader}>
              <Ionicons name="warning" size={22} color={COLORS.primary} />
              <Text style={styles.warningTitle}>All your data will be lost</Text>
            </View>
            <Text style={styles.warningIntro}>Deleting your account permanently removes:</Text>
            {LOST.map((item) => (
              <View key={item} style={styles.lostRow}>
                <Ionicons name="close-circle" size={16} color={COLORS.primary} />
                <Text style={styles.lostText}>{item}</Text>
              </View>
            ))}
            <Text style={styles.warningFinal}>This can't be undone, and unused points can't be recovered.</Text>
          </View>

          <View style={styles.card}>
            {error ? <FormError message={error} /> : null}
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>ENTER YOUR PASSWORD TO CONFIRM</Text>
              <TextInput
                style={formStyles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                editable={!deleting}
                accessibilityLabel="password"
                returnKeyType="done"
                onSubmitEditing={remove}
              />
            </View>
            <Pressable
              style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed, deleting && styles.disabled]}
              onPress={remove}
              disabled={deleting}
              accessibilityRole="button"
            >
              {deleting ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.buttonText}>Delete my account</Text>
              )}
            </Pressable>
            <Pressable
              onPress={() => navigation.goBack()}
              disabled={deleting}
              style={styles.keepRow}
              accessibilityRole="button"
            >
              <Text style={styles.keepText}>Keep my account</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ...accountStyles,
  warning: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    padding: 18,
    gap: 8,
  },
  warningHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  warningTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800' },
  warningIntro: { color: COLORS.ink, fontSize: 14 },
  lostRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lostText: { color: COLORS.ink, fontSize: 14, flex: 1 },
  warningFinal: { color: COLORS.ink, fontSize: 14, fontWeight: '700', marginTop: 4 },
  deleteButton: {
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  keepRow: { alignItems: 'center', paddingVertical: 6 },
  keepText: { color: COLORS.muted, fontSize: 14, fontWeight: '700' },
});
