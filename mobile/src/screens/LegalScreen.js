import { useRef } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LegalDocument from '../components/LegalDocument';
import { LEGAL_DOCS } from '../data/legal';
import { COLORS } from '../theme/colors';
import BackLink from '../components/BackLink';

// Terms and Conditions or Privacy Policy, opened from Settings (route param `doc`).
export default function LegalScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const doc = LEGAL_DOCS[route.params?.doc] || LEGAL_DOCS.terms;
  const scroller = useRef(null);
  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <ScrollView ref={scroller} contentContainerStyle={styles.content}>
        <BackLink onPress={() => navigation.goBack()} />
        <LegalDocument doc={doc} scrollTo={(y) => scroller.current?.scrollTo({ y, animated: true })} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 22, paddingBottom: 48 },
});
