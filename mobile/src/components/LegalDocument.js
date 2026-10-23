import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LEGAL_UPDATED } from '../data/legal';
import { COLORS } from '../theme/colors';

// "Location: while you walk…" → bold "Location:" then the rest.
function splitLabel(text) {
  const match = /^([^:.]{2,40}):\s(.*)$/s.exec(text);
  return match ? [match[1], match[2]] : [null, text];
}

// Shows the Terms and Conditions or Privacy Policy (from src/data/legal.js):
// header, "Summary" box, contents, then numbered section cards.
// `scrollTo(y)` (the parent ScrollView's) lets the contents jump to a section.
export default function LegalDocument({ doc, scrollTo }) {
  const rootY = useRef(0);
  const sectionY = useRef({});

  return (
    <View
      onLayout={(e) => {
        rootY.current = e.nativeEvent.layout.y;
      }}
    >
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name={doc.icon} size={28} color={COLORS.primary} />
        </View>
        <View style={styles.headerCopy}>
          <Text style={styles.title} accessibilityRole="header">
            {doc.title}
          </Text>
          <View style={styles.updatedPill}>
            <Text style={styles.updated}>Last updated {LEGAL_UPDATED}</Text>
          </View>
        </View>
      </View>

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>Summary</Text>
        {doc.summary.map((text) => (
          <View key={text} style={styles.summaryRow}>
            <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} style={styles.summaryIcon} />
            <Text style={styles.summaryText}>{text}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.intro}>{doc.intro}</Text>

      <View style={styles.contents}>
        <Text style={styles.contentsLabel}>CONTENTS</Text>
        {doc.sections.map((section, index) => (
          <Pressable
            key={section.heading}
            onPress={() => scrollTo?.(rootY.current + (sectionY.current[index] ?? 0) - 8)}
            disabled={!scrollTo}
            style={({ pressed }) => [styles.contentsRow, pressed && styles.pressed]}
            accessibilityRole={scrollTo ? 'link' : 'text'}
          >
            <Text style={styles.contentsNumber}>{index + 1}</Text>
            <Text style={styles.contentsText}>{section.heading}</Text>
          </Pressable>
        ))}
      </View>

      {doc.sections.map((section, index) => (
        <View
          key={section.heading}
          style={styles.section}
          onLayout={(e) => {
            sectionY.current[index] = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.sectionHeader}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{index + 1}</Text>
            </View>
            <Text style={styles.heading} accessibilityRole="header">
              {section.heading}
            </Text>
          </View>
          {(section.paragraphs || []).map((text) => (
            <Text key={text} style={styles.paragraph}>
              {text}
            </Text>
          ))}
          {(section.bullets || []).map((text) => {
            const [label, rest] = splitLabel(text);
            return (
              <View key={text} style={styles.bulletRow}>
                <View style={styles.bulletDot} />
                <Text style={styles.bulletText}>
                  {label ? <Text style={styles.bulletLabel}>{label}: </Text> : null}
                  {rest}
                </Text>
              </View>
            );
          })}
          {(section.paragraphs2 || []).map((text) => (
            <Text key={text} style={styles.paragraph}>
              {text}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  headerIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: { flex: 1, gap: 6 },
  title: { color: COLORS.ink, fontSize: 26, fontWeight: '800' },
  updatedPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.sand,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  updated: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  summary: { backgroundColor: COLORS.primarySoft, borderRadius: 20, padding: 16, gap: 8 },
  summaryTitle: { color: COLORS.primary, fontSize: 15, fontWeight: '800', marginBottom: 2 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryIcon: { marginTop: 2 },
  summaryText: { flex: 1, color: COLORS.ink, fontSize: 14, lineHeight: 21 },
  intro: { color: COLORS.muted, fontSize: 14, lineHeight: 21, marginTop: 16 },
  contents: {
    marginTop: 16,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  contentsLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginBottom: 4 },
  contentsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  contentsNumber: { width: 18, color: COLORS.primary, fontSize: 14, fontWeight: '800', textAlign: 'right' },
  contentsText: { flex: 1, color: COLORS.ink, fontSize: 14, fontWeight: '600' },
  section: { marginTop: 14, backgroundColor: COLORS.card, borderRadius: 20, padding: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  badge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  heading: { flex: 1, color: COLORS.ink, fontSize: 17, fontWeight: '800' },
  paragraph: { color: COLORS.ink, fontSize: 14, lineHeight: 21, marginTop: 8 },
  bulletRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.primary, marginTop: 8 },
  bulletText: { flex: 1, color: COLORS.ink, fontSize: 14, lineHeight: 21 },
  bulletLabel: { fontWeight: '800' },
  pressed: { opacity: 0.6 },
});
