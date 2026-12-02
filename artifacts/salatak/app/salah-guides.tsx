import { Feather } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useSalatak } from '@/providers/SalatakProvider';

type GuideId = 'solar' | 'lunar' | 'night';
type GuideSource = { label: string; url: string };
type PrayerGuide = {
  id: GuideId;
  title: string;
  status: string;
  summary: string;
  steps: string[];
  note?: string;
  sources: GuideSource[];
};

const SOLAT_AL_AYAT_AR = 'https://www.sistani.org/arabic/book/23720/4665/';
const SOLAT_AL_AYAT_EN = 'https://www.sistani.org/english/book/48/2274/';
const NIGHT_PRAYER_AR = 'https://www.sistani.org/arabic/qa/0552/#6348';
const NIGHT_PRAYER_EN = 'https://www.sistani.org/english/book/48/2215/';
const NIGHT_PRAYER_TIME_EN = 'https://www.sistani.org/english/qa/01274/';
const PRAYER_RECITATION_EN = 'https://www.sistani.org/english/book/48/2233/';

function getGuides(isArabic: boolean): PrayerGuide[] {
  if (isArabic) {
    const eclipseSteps = (name: string) => [
      `انوِ صلاة الآيات عند ${name} قربةً إلى الله، ثم كبّر تكبيرة الإحرام.`,
      'اقرأ سورة الحمد وسورة كاملة، ثم اركع. ارفع رأسك واقفاً.',
      'كرّر قراءة الحمد وسورة كاملة ثم الركوع، حتى تتم خمسة ركوعات في الركعة الأولى.',
      'بعد الركوع الخامس، ارفع رأسك واسجد سجدتين، ثم قم للركعة الثانية.',
      'افعل في الركعة الثانية كما فعلت في الأولى: خمس ركوعات، ثم سجدتان.',
      'بعد السجدة الثانية، تشهّد وسلّم.',
    ];
    const eclipseSources = [
      { label: 'كيفية صلاة الآيات - مكتب السيد السيستاني', url: SOLAT_AL_AYAT_AR },
      { label: 'متى تجب صلاة الآيات؟', url: 'https://www.sistani.org/arabic/book/19/8119/' },
    ];

    return [
      {
        id: 'solar',
        title: 'كسوف الشمس',
        status: 'واجبة عند الكسوف',
        summary: 'تُصلّى صلاة الآيات عند كسوف الشمس، حتى لو كان جزئياً. طريقتها ركعتان، في كل ركعة خمسة ركوعات.',
        steps: eclipseSteps('كسوف الشمس'),
        note: 'هذه هي الطريقة التي تُقرأ فيها الحمد وسورة كاملة قبل كل ركوع. توجد أيضاً طريقة فقهية لتقسيم السورة بين الركوعات.',
        sources: eclipseSources,
      },
      {
        id: 'lunar',
        title: 'خسوف القمر',
        status: 'واجبة عند الخسوف',
        summary: 'تُصلّى صلاة الآيات عند خسوف القمر، حتى لو كان جزئياً. طريقتها مثل صلاة كسوف الشمس.',
        steps: eclipseSteps('خسوف القمر'),
        note: 'ابدأ الصلاة أثناء الكسوف أو الخسوف. راجع فتوى مرجع تقليدك لتفاصيل الوقت والقضاء.',
        sources: eclipseSources,
      },
      {
        id: 'night',
        title: 'صلاة الليل',
        status: 'مستحبة',
        summary: 'إحدى عشرة ركعة: ثماني ركعات نافلة الليل، وركعتا الشفع، وركعة الوتر. يبدأ وقتها من أول الليل، والأفضل قرب الفجر.',
        steps: [
          'صلِّ ثماني ركعات بنية نافلة الليل، ركعتين ركعتين. اقرأ الحمد في كل ركعة، ويجوز قراءة سورة بعدها، ثم أتمّ الركوع والسجود، واختم الركعة الثانية بالتشهّد والتسليم.',
          'صلِّ ركعتي الشفع بنية الشفع. اقرأ الحمد في كل ركعة، ويجوز قراءة سورة بعدها، ثم تشهّد وسلّم بعد السجود في الركعة الثانية.',
          'صلِّ ركعة واحدة بنية الوتر: اقرأ الحمد، ويجوز قراءة سورة بعدها، ثم اقنت قبل الركوع. أتمّ الركوع والسجدتين، ثم تشهّد وسلّم.',
        ],
        note: 'قراءة سورة بعد الحمد ليست واجبة في الصلاة المستحبة. القنوت في الوتر مستحب، ولا يشترط فيه ذكر مخصوص. ويجوز عند ضيق الوقت الاقتصار على الشفع والوتر، أو الوتر وحدها.',
        sources: [
          { label: 'صلاة الليل - مكتب السيد السيستاني', url: NIGHT_PRAYER_AR },
          { label: 'حكم قراءة السورة في الصلاة المستحبة - المصدر الرسمي', url: PRAYER_RECITATION_EN },
        ],
      },
    ];
  }

  const eclipseSteps = (name: string) => [
    `Make the intention for Ṣalāt al-Āyāt for the ${name}, seeking nearness to Allah, then say the opening takbīr.`,
    'Recite Sūrat al-Ḥamd and one complete surah, then bow (rukūʿ). Rise fully.',
    'Recite al-Ḥamd and a complete surah again, then bow. Repeat until you have completed five rukūʿs in the first rakʿah.',
    'After the fifth rukūʿ, rise and perform two prostrations (sujūd), then stand for the second rakʿah.',
    'Perform the second rakʿah the same way: five rukūʿs, followed by two prostrations.',
    'After the second prostration, recite tashahhud and salām.',
  ];
  const eclipseSources = [
    { label: 'Ṣalāt al-Āyāt method — Sistani.org', url: SOLAT_AL_AYAT_EN },
    { label: 'When Ṣalāt al-Āyāt is required', url: 'https://www.sistani.org/english/book/48/2273/' },
  ];

  return [
    {
      id: 'solar',
      title: 'Solar eclipse prayer',
      status: 'Obligatory for an eclipse',
      summary: 'Ṣalāt al-Āyāt is performed for a solar eclipse, including a partial eclipse. It has two rakʿahs, each with five rukūʿs.',
      steps: eclipseSteps('solar eclipse'),
      note: 'This is the method of reciting al-Ḥamd and a complete surah before each rukūʿ. There is also a method that divides one surah across the rukūʿs.',
      sources: eclipseSources,
    },
    {
      id: 'lunar',
      title: 'Lunar eclipse prayer',
      status: 'Obligatory for an eclipse',
      summary: 'Ṣalāt al-Āyāt is performed for a lunar eclipse, including a partial eclipse. Its method is the same as for a solar eclipse.',
      steps: eclipseSteps('lunar eclipse'),
      note: 'Begin the prayer during the eclipse. For timing and make-up details, consult the ruling of your marjaʿ.',
      sources: eclipseSources,
    },
    {
      id: 'night',
      title: 'Ṣalāt al-Layl (Night Prayer)',
      status: 'Recommended',
      summary: 'Eleven rakʿahs: eight units of the night nafilah, two for Shafʿ, and one for Witr. Its time begins at night; the best time is near dawn.',
      steps: [
        'Pray eight rakʿahs as the night nafilah, in pairs. Recite al-Ḥamd in each rakʿah; adding another surah is allowed. Complete rukūʿ and prostrations, then finish the second rakʿah with tashahhud and salām.',
        'Pray two rakʿahs with the intention of Shafʿ. Recite al-Ḥamd in each rakʿah; adding another surah is allowed. After prostrations in the second rakʿah, recite tashahhud and salām.',
        'Pray one rakʿah with the intention of Witr: recite al-Ḥamd (you may add a surah), then make qunūt before rukūʿ. Complete rukūʿ and two prostrations, followed by tashahhud and salām.',
      ],
      note: 'Reciting an additional surah is not required in recommended prayers. Qunūt in Witr is recommended; no specific wording is required. If time is short, one may pray only Shafʿ and Witr, or Witr alone.',
      sources: [
        { label: 'Recommended prayers — Sistani.org', url: NIGHT_PRAYER_EN },
        { label: 'Night Prayer questions — Sistani.org', url: NIGHT_PRAYER_TIME_EN },
        { label: 'Recitation in prayer — Sistani.org', url: PRAYER_RECITATION_EN },
      ],
    },
  ];
}

export default function SalahGuidesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { appLanguage } = useSalatak();
  const isArabic = appLanguage === 'ar';
  const [activeGuideId, setActiveGuideId] = useState<GuideId>('solar');
  const guides = useMemo(() => getGuides(isArabic), [isArabic]);
  const guide = guides.find((item) => item.id === activeGuideId) ?? guides[0];
  const copy = isArabic
    ? {
        back: 'رجوع',
        eyebrow: 'دليل الصلاة',
        title: 'كيف أُصلّي؟',
        sourceNote: 'هذا شرح مختصر وفق الأحكام المنشورة لمكتب السيد السيستاني في الفقه الجعفري. قد تختلف بعض التفاصيل باختلاف مرجع التقليد؛ راجع فتوى مرجعك عند الحاجة.',
        steps: 'الخطوات',
        sources: 'المصادر الفقهية',
      }
    : {
        back: 'Back',
        eyebrow: 'Prayer guide',
        title: 'How to pray',
        sourceNote: 'A brief guide based on Jaʿfarī rulings published by the office of Sayyid al-Sistani. Some details may differ by marjaʿ; consult your own marjaʿ when needed.',
        steps: 'Steps',
        sources: 'Fiqh sources',
      };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.back}
          onPress={() => router.back()}
          style={[styles.backRow, isArabic ? null : styles.backRowEnglish]}
          hitSlop={10}
        >
          <Feather name={isArabic ? 'chevron-right' : 'chevron-left'} size={17} color={colors.mutedForeground} />
          <Text style={[styles.backText, { color: colors.mutedForeground }]}>{copy.back}</Text>
        </Pressable>

        <View style={[styles.header, isArabic ? null : styles.rowEnglish]}>
          <View style={[styles.headerIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="book-open" size={20} color={colors.primary} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: colors.deepMuted, textAlign: isArabic ? 'right' : 'left' }]}>{copy.eyebrow}</Text>
            <Text style={[styles.title, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{copy.title}</Text>
          </View>
        </View>

        <View style={[styles.sourceNote, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <Feather name="info" size={17} color={colors.primary} />
          <Text style={[styles.sourceNoteText, { color: colors.deepMuted, textAlign: isArabic ? 'right' : 'left' }]}>{copy.sourceNote}</Text>
        </View>

        <View style={[styles.selector, isArabic ? null : styles.rowEnglish]}>
          {guides.map((item) => {
            const selected = item.id === activeGuideId;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setActiveGuideId(item.id)}
                style={[
                  styles.selectorButton,
                  {
                    backgroundColor: selected ? colors.primary : colors.card,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.selectorText, { color: selected ? colors.white : colors.deepMuted }]}>
                  {item.id === 'solar'
                    ? (isArabic ? 'كسوف الشمس' : 'Solar')
                    : item.id === 'lunar'
                      ? (isArabic ? 'خسوف القمر' : 'Lunar')
                      : (isArabic ? 'صلاة الليل' : 'Night')}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.guideCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.guideHeading, isArabic ? null : styles.rowEnglish]}>
            <View style={[styles.statusPill, { backgroundColor: guide.id === 'night' ? colors.secondary : colors.cream }]}>
              <Text style={[styles.statusText, { color: colors.primary }]}>{guide.status}</Text>
            </View>
            <Text style={[styles.guideTitle, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{guide.title}</Text>
          </View>
          <Text style={[styles.summary, { color: colors.deepMuted, textAlign: isArabic ? 'right' : 'left' }]}>{guide.summary}</Text>

          <Text style={[styles.sectionTitle, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{copy.steps}</Text>
          <View style={styles.steps}>
            {guide.steps.map((step, index) => (
              <View key={`${guide.id}-step-${index}`} style={[styles.stepRow, isArabic ? null : styles.stepRowEnglish]}>
                <View style={[styles.stepNumber, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.stepNumberText, { color: colors.primary }]}>{index + 1}</Text>
                </View>
                <Text style={[styles.stepText, { color: colors.deepMuted, textAlign: isArabic ? 'right' : 'left' }]}>{step}</Text>
              </View>
            ))}
          </View>

          {guide.note ? (
            <View style={[styles.note, { borderTopColor: colors.border }]}>
              <Feather name="info" size={15} color={colors.gold} />
              <Text style={[styles.noteText, { color: colors.deepMuted, textAlign: isArabic ? 'right' : 'left' }]}>{guide.note}</Text>
            </View>
          ) : null}

          <Text style={[styles.sectionTitle, styles.sourcesTitle, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{copy.sources}</Text>
          {guide.sources.map((source) => (
            <Pressable
              key={source.url}
              accessibilityRole="link"
              onPress={() => { void Linking.openURL(source.url); }}
              style={[styles.sourceLink, isArabic ? null : styles.rowEnglish]}
            >
              <Feather name="external-link" size={15} color={colors.primary} />
              <Text style={[styles.sourceLinkText, { color: colors.primary, textAlign: isArabic ? 'right' : 'left' }]}>{source.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14, gap: 14 },
  backRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
  backRowEnglish: { flexDirection: 'row', alignSelf: 'flex-start' },
  backText: { fontSize: 13, fontWeight: '600' },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  rowEnglish: { flexDirection: 'row' },
  headerIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1 },
  eyebrow: { fontSize: 12 },
  title: { fontSize: 25, fontWeight: '700', marginTop: 3 },
  sourceNote: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9, borderWidth: 1, borderRadius: 14, padding: 12 },
  sourceNoteText: { flex: 1, fontSize: 12, lineHeight: 19 },
  selector: { flexDirection: 'row-reverse', gap: 8 },
  selectorButton: { flex: 1, minHeight: 40, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  selectorText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  guideCard: { borderWidth: 1, borderRadius: 18, padding: 15 },
  guideHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  guideTitle: { flex: 1, fontSize: 19, fontWeight: '700' },
  statusPill: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6 },
  statusText: { fontSize: 10, fontWeight: '700', textAlign: 'center' },
  summary: { fontSize: 13, lineHeight: 21, marginTop: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginTop: 20, marginBottom: 12 },
  steps: { gap: 13 },
  stepRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  stepRowEnglish: { flexDirection: 'row' },
  stepNumber: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumberText: { fontSize: 12, fontWeight: '700' },
  stepText: { flex: 1, fontSize: 13, lineHeight: 21 },
  note: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, marginTop: 16 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 19 },
  sourcesTitle: { marginTop: 18, marginBottom: 8 },
  sourceLink: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingVertical: 7 },
  sourceLinkText: { flex: 1, fontSize: 12, lineHeight: 18, textDecorationLine: 'underline' },
});
