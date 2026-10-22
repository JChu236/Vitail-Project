import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { HELP_CONTACT, helpTopics } from '../data/help';
import { COLORS } from '../theme/colors';

// Help & FAQ (Settings → Help & FAQ): questions grouped by topic; tap one to
// see the answer.
export default function HelpScreen() {
  const navigation = useNavigation();
  const topics = helpTopics();
  const [open, setOpen] = useState(null);

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.back} hitSlop={8}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">Help & FAQ</Text>

        {topics.map((topic) => (
          <View key={topic.title} style={styles.topic}>
            <View style={styles.topicHeader}>
              <Ionicons name={topic.icon} size={18} color={COLORS.primary} />
              <Text style={styles.topicTitle}>{topic.title.toUpperCase()}</Text>
            </View>
            <View style={styles.card}>
              {topic.questions.map(({ q, a }, index) => {
                const id = `${topic.title}|${q}`;
                const expanded = open === id;
                return (
                  <View key={q}>
                    {index > 0 ? <View style={styles.divider} /> : null}
                    <Pressable
                      onPress={() => setOpen(expanded ? null : id)}
                      style={({ pressed }) => [styles.question, pressed && styles.pressed]}
                      accessibilityRole="button"
                      accessibilityState={{ expanded }}
                    >
                      <Text style={styles.questionText}>{q}</Text>
                      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.muted} />
                    </Pressable>
                    {expanded ? <Text style={styles.answer}>{a}</Text> : null}
                  </View>
                );
              })}
            </View>
          </View>
        ))}

        <View style={styles.more}>
          <Text style={styles.moreTitle}>Still need help?</Text>
          <Text style={styles.moreText}>Email us at {HELP_CONTACT} and we'll get back to you.</Text>
          <View style={styles.links}>
            <Pressable onPress={() => navigation.navigate('Walkthrough')} accessibilityRole="button" hitSlop={6}>
              <Text style={styles.link}>App tour</Text>
            </Pressable>
            <Pressable onPress={() => navigation.navigate('Legal', { doc: 'terms' })} accessibilityRole="button" hitSlop={6}>
              <Text style={styles.link}>Terms</Text>
            </Pressable>
            <Pressable onPress={() => navigation.navigate('Legal', { doc: 'privacy' })} accessibilityRole="button" hitSlop={6}>
              <Text style={styles.link}>Privacy</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.parchment },
  content: { padding: 20, paddingBottom: 48 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  title: { color: COLORS.ink, fontSize: 28, fontWeight: '800' },
  topic: { marginTop: 18 },
  topicHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  topicTitle: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  card: { backgroundColor: COLORS.card, borderRadius: 20, paddingHorizontal: 16 },
  divider: { height: 1, backgroundColor: COLORS.border },
  question: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 15 },
  questionText: { flex: 1, color: COLORS.ink, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  answer: { color: COLORS.ink, fontSize: 14, lineHeight: 21, paddingBottom: 15, marginTop: -4 },
  pressed: { opacity: 0.7 },
  more: { marginTop: 26, backgroundColor: COLORS.primarySoft, borderRadius: 20, padding: 18, gap: 6 },
  moreTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  moreText: { color: COLORS.ink, fontSize: 14, lineHeight: 20 },
  links: { flexDirection: 'row', gap: 18, marginTop: 6 },
  link: { color: COLORS.primary, fontSize: 14, fontWeight: '800' },
});
