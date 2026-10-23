import { StyleSheet } from 'react-native';
import { COLORS } from './colors';

// Styles shared by the account pages opened from Settings (Change password,
// Delete account).
export const accountStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.parchment },
  content: { paddingHorizontal: 20, paddingTop: 32, paddingBottom: 32, gap: 14 },
  title: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 15, marginTop: -6 },
  card: { backgroundColor: COLORS.card, borderRadius: 22, padding: 19, gap: 14 },
  field: { gap: 6 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  passwordRow: { justifyContent: 'center' },
  passwordInput: { paddingRight: 46 },
  eyeBtn: { position: 'absolute', right: 6, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  successBanner: {
    backgroundColor: COLORS.successSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.success,
    padding: 12,
  },
  successText: { color: COLORS.successText, fontSize: 13, fontWeight: '700' },
  button: {
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonText: { color: COLORS.white, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.55 },
});
