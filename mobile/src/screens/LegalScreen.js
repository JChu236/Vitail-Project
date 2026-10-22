import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LegalDocument from '../components/LegalDocument';
import { LEGAL_DOCS } from '../data/legal';
import { COLORS } from '../theme/colors';

// Terms and Conditions or Privacy Policy, opened from Settings (route param `doc`).
export default function LegalScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const doc = LEGAL_DOCS[route.params?.doc] || LEGAL_DOCS.terms;
  const scroller = useRef(null);
  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <ScrollView ref={scroller} contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.back} hitSlop={8}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <LegalDocument doc={doc} scrollTo={(y) => scroller.current?.scrollTo({ y, animated: true })} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 22, paddingBottom: 48 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
});
