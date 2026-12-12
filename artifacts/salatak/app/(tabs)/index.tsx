import { Feather, Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useSalatak } from '@/providers/SalatakProvider';
import { PRAYER_METHODS, usePrayerTimes, type PrayerId } from '@/hooks/usePrayerTimes';
import { usePrayerNotifications } from '@/hooks/usePrayerNotifications';
import { formatHijriDate, toArabicIndicDigits } from '@/hooks/useHijriDate';

const PRAYER_META: Record<PrayerId, { name: string; english: string; icon: keyof typeof Feather.glyphMap }> = {
  fajr: { name: 'الفجر', english: 'Fajr', icon: 'sunrise' },
  dhuhr: { name: 'الظهر', english: 'Dhuhr', icon: 'sun' },
  asr: { name: 'العصر', english: 'Asr', icon: 'cloud' },
  maghrib: { name: 'المغرب', english: 'Maghrib', icon: 'sunset' },
  isha: { name: 'العشاء', english: 'Isha', icon: 'moon' },
};
const PRAYER_ORDER: PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

// Bundled fallback — used until location permission is granted / resolved,
// or if it's ever denied. Beirut coordinates, matching this app's original
// default city.
const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const GREGORIAN_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

function formatGregorianArabic(date: Date): string {
  const weekday = WEEKDAYS[date.getDay()];
  const day = toArabicIndicDigits(date.getDate());
  const month = GREGORIAN_MONTHS[date.getMonth()];
  const year = toArabicIndicDigits(date.getFullYear());
  return `${weekday}، ${day} ${month} ${year}`;
}

function formatClock(date: Date, format: '12h' | '24h'): string {
  if (format === '12h') return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function SectionTitle({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.deep }]}>{title}</Text>
      {action ? (
        <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={onPress} hitSlop={10}>
          <Text style={[styles.sectionAction, { color: colors.primary }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function CountdownValue({ targetTime, color }: { targetTime: Date | null; color: string }) {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []));

  const label = targetTime ? formatCountdown(targetTime.getTime() - now) : '--:--:--';
  return <Text style={[styles.countdownValue, { color }]}>{label}</Text>;
}

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { completedPrayers, togglePrayer, notificationsEnabled, selectedCity, prayerMethod, asrMadhab, prayerOffsets, prayerNotifications, notificationLeadMinutes, timeFormat, hijriOffset } = useSalatak();

  const [now, setNow] = useState(() => new Date());
  const { today, sunset, nextPrayer, locationLabel, coords, loading: locationLoading } = usePrayerTimes(now, selectedCity, prayerMethod, asrMadhab, prayerOffsets);
  usePrayerNotifications(coords, notificationsEnabled, today, prayerMethod, asrMadhab, prayerOffsets, prayerNotifications, notificationLeadMinutes);
  const nextPrayerAt = nextPrayer?.time.getTime() ?? null;
  useFocusEffect(useCallback(() => {
    const refresh = () => setNow(new Date());
    refresh();
    const minuteTimer = setInterval(refresh, 60_000);
    const prayerTimer = nextPrayerAt === null
      ? undefined
      : setTimeout(refresh, Math.max(0, nextPrayerAt - Date.now() + 1000));
    return () => {
      clearInterval(minuteTimer);
      if (prayerTimer !== undefined) clearTimeout(prayerTimer);
    };
  }, [nextPrayerAt]));

  const prayers = PRAYER_ORDER.map((id) => ({
    id,
    ...PRAYER_META[id],
    time: today ? formatClock(today[id], timeFormat) : '--:--',
  }));
  const completedCount = prayers.filter((prayer) => completedPrayers[prayer.id]).length;

  const nextId: PrayerId = nextPrayer?.id ?? 'maghrib';
  const nextMeta = PRAYER_META[nextId];
  const nextTimeLabel = nextPrayer ? formatClock(nextPrayer.time, timeFormat) : '--:--';
  const sunsetLabel = sunset ? formatClock(sunset, timeFormat) : '--:--';
  const locationText = coords ? (locationLabel ?? 'موقعك الحالي') : 'لم يتم تحديد الموقع';

  // Progress through the gap between the previous and next prayer, for the
  // progress bar under the countdown. Falls back to a fixed value when we
  // don't have real prayer times yet.
  let progressPercent = 58;
  if (today && nextPrayer) {
    const order = PRAYER_ORDER;
    const nextIndex = order.indexOf(nextId);
    const prevTime = nextIndex > 0
      ? today[order[nextIndex - 1]].getTime()
      : nextPrayer.time.getTime() > today.fajr.getTime()
        ? today.isha.getTime()
        : nextPrayer.time.getTime() - 6 * 60 * 60 * 1000;
    const span = nextPrayer.time.getTime() - prevTime;
    const elapsed = now.getTime() - prevTime;
    progressPercent = span > 0 ? Math.min(100, Math.max(0, Math.round((elapsed / span) * 100))) : 0;
  }

  const open = (route: '/quran' | '/duas' | '/more') => {
    router.push(route);
  };

  const handlePrayer = (prayerId: string) => {
    void Haptics.selectionAsync();
    togglePrayer(prayerId);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.kicker, { color: colors.deepMuted }]}>{formatGregorianArabic(now)}</Text>
            <Text style={[styles.greeting, { color: colors.deep }]}>السلام عليكم</Text>
            <Text style={[styles.subGreeting, { color: colors.mutedForeground }]}>نسأل الله أن يتقبل طاعتكم</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="فتح المزيد والإعدادات" style={[styles.avatar, { backgroundColor: colors.secondary }]} onPress={() => open('/more')}>
            <Text style={[styles.avatarText, { color: colors.primary }]}>ص</Text>
          </Pressable>
        </View>

        {!coords && !locationLoading && (
          <Pressable accessibilityRole="button" accessibilityLabel="فتح إعدادات الموقع" onPress={() => open('/more')} style={[styles.warning, { backgroundColor: colors.cream, borderColor: colors.accent }]}>
            <Feather name="alert-triangle" size={15} color={colors.accentForeground} />
            <Text style={[styles.warningText, { color: colors.deep }]}>فعّل الموقع أو اختر مدينتك لعرض مواقيم دقيقة</Text>
          </Pressable>
        )}
        <View style={[styles.locationRow, { backgroundColor: colors.secondary }]}>
          <Ionicons name="location-outline" size={16} color={colors.primary} />
          <Text style={[styles.locationText, { color: colors.deepMuted }]}>{locationText}</Text>
          <View style={styles.locationSpacer} />
          <Text style={[styles.hijriText, { color: colors.primary }]}>{formatHijriDate(now, hijriOffset)}</Text>
          <Feather name="chevron-left" size={15} color={colors.primary} />
        </View>
        <Text style={[styles.methodText, { color: colors.mutedForeground }]}>طريقة الحساب: {PRAYER_METHODS[prayerMethod]}</Text>

        <View style={[styles.nextPrayerCard, { backgroundColor: colors.strongSurface }]}>
          <View style={styles.nextPrayerTop}>
            <View>
              <Text style={styles.nextLabel}>الصلاة القادمة</Text>
              <Text style={styles.nextName}>{nextMeta.name} <Text style={styles.nextEnglish}>{nextMeta.english}</Text></Text>
            </View>
            <View style={styles.countdownPill}>
              <CountdownValue targetTime={nextPrayer?.time ?? null} color={colors.deep} />
              <Text style={[styles.countdownCaption, { color: colors.deepMuted }]}>متبقي</Text>
            </View>
          </View>
          <View style={styles.nextPrayerBottom}>
            <View style={styles.nextTimeWrap}>
              <Text style={styles.nextTime}>{nextTimeLabel}</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { backgroundColor: colors.gold, width: `${progressPercent}%` }]} />
            </View>
            <Text style={styles.sunsetText}>غروب الشمس {sunsetLabel}</Text>
          </View>
        </View>

        <SectionTitle title="مواقيت الصلاة" action={completedCount === 5 ? 'تمت جميع الصلوات' : `${completedCount}/5 مكتملة`} />
        <View style={[styles.prayerList, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {today ? (
            <View style={[styles.astronomicalRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {[
                ['إمساك', today.imsak],
                ['الشروق', today.sunrise],
                ['الغروب', today.sunset],
                ['منتصف الليل', today.midnight],
              ].map(([label, time]) => (
                <View key={label as string} style={styles.astronomicalItem}>
                  <Text style={[styles.astronomicalLabel, { color: colors.mutedForeground }]}>{label as string}</Text>
                  <Text style={[styles.astronomicalTime, { color: colors.deep }]}>{formatClock(time as Date, timeFormat)}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {prayers.map((prayer, index) => {
            const isCompleted = completedPrayers[prayer.id];
            const isNext = prayer.id === nextId;
            return (
              <Pressable
                key={prayer.id}
                accessibilityRole="button"
                accessibilityLabel={`${prayer.name}: ${isCompleted ? 'مكتملة' : 'تحديد كمكتملة'}`}
                onPress={() => handlePrayer(prayer.id)}
                style={({ pressed }) => [
                  styles.prayerRow,
                  index < prayers.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
                  isNext && { backgroundColor: colors.cream },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={[styles.prayerIcon, { backgroundColor: isNext ? '#F4E4B7' : colors.secondary }]}>
                  <Feather name={prayer.icon} size={17} color={isNext ? colors.accentForeground : colors.primary} />
                </View>
                <View style={styles.prayerNameWrap}>
                  <Text style={[styles.prayerName, { color: colors.deep }]}>{prayer.name}</Text>
                  <Text style={[styles.prayerEnglish, { color: colors.mutedForeground }]}>{prayer.english}</Text>
                </View>
                <Text style={[styles.prayerTime, { color: colors.deep }]}>{prayer.time}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${isCompleted ? 'إلغاء' : 'تحديد'} ${prayer.name}`}
                  onPress={() => handlePrayer(prayer.id)}
                  style={[styles.checkCircle, { borderColor: isCompleted ? colors.success : colors.border, backgroundColor: isCompleted ? colors.success : colors.background }]}
                >
                  {isCompleted ? <Feather name="check" size={13} color={colors.white} /> : null}
                </Pressable>
              </Pressable>
            );
          })}
        </View>

        <SectionTitle title="الوصول السريع" />
        <View style={styles.quickGrid}>
          <Pressable accessibilityRole="button" accessibilityLabel="فتح القرآن الكريم" onPress={() => open('/quran')} style={({ pressed }) => [styles.quickCard, { backgroundColor: colors.secondary }, pressed && styles.pressed]}>
            <View style={[styles.quickIcon, { backgroundColor: colors.secondary }]}><Feather name="book-open" size={20} color={colors.primary} /></View>
            <Text style={[styles.quickTitle, { color: colors.deep }]}>القرآن الكريم</Text>
            <Text style={[styles.quickSubtitle, { color: colors.deepMuted }]}>واصل من يس</Text>
            <View style={[styles.quickArrow, { backgroundColor: colors.primary }]}><Feather name="arrow-up-left" size={14} color={colors.white} /></View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="فتح الأدعية" onPress={() => open('/duas')} style={({ pressed }) => [styles.quickCard, { backgroundColor: colors.cream }, pressed && styles.pressed]}>
            <View style={[styles.quickIcon, { backgroundColor: colors.accent }]}><Feather name="heart" size={20} color={colors.accentForeground} /></View>
            <Text style={[styles.quickTitle, { color: colors.deep }]}>الأدعية اليومية</Text>
            <Text style={[styles.quickSubtitle, { color: colors.deepMuted }]}>وردك اليومي</Text>
            <View style={[styles.quickArrow, { backgroundColor: colors.accentForeground }]}><Feather name="arrow-up-left" size={14} color={colors.white} /></View>
          </Pressable>
        </View>

        <View style={[styles.quoteCard, { backgroundColor: colors.coral }]}>
          <Text style={styles.quoteMark}>"</Text>
          <Text style={styles.quoteText}>ألا بذكر الله تطمئن القلوب</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14 },
  header: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontSize: 12, fontWeight: '500', textAlign: 'right' },
  greeting: { fontSize: 28, fontWeight: '700', marginTop: 7, textAlign: 'right', letterSpacing: -0.4 },
  subGreeting: { fontSize: 13, marginTop: 3, textAlign: 'right' },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 21, fontWeight: '700' },
  warning: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 13, padding: 11, marginTop: 18 },
  warningText: { flex: 1, textAlign: 'right', fontSize: 12, fontWeight: '600' },
  locationRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginTop: 10 },
  methodText: { fontSize: 10, textAlign: 'right', marginTop: 6, marginBottom: 8 },
  astronomicalRow: { borderWidth: 1, borderRadius: 16, padding: 12, flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 10 },
  astronomicalItem: { alignItems: 'center', flex: 1 },
  astronomicalLabel: { fontSize: 10 },
  astronomicalTime: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  locationText: { fontSize: 12, marginLeft: 5 },
  locationSpacer: { flex: 1 },
  hijriText: { fontSize: 11, marginRight: 4 },
  nextPrayerCard: { borderRadius: 22, padding: 19, marginTop: 14 },
  nextPrayerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  nextLabel: { color: '#B6D2CB', fontSize: 12, textAlign: 'right', marginBottom: 7 },
  nextName: { color: '#FFF9ED', fontSize: 25, fontWeight: '700', textAlign: 'right' },
  nextEnglish: { color: '#9EBBB4', fontSize: 13, fontWeight: '500' },
  countdownPill: { backgroundColor: '#2A6761', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, alignItems: 'center' },
  countdownValue: { fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  countdownCaption: { fontSize: 10, marginTop: 2 },
  nextPrayerBottom: { flexDirection: 'row', alignItems: 'center', marginTop: 24 },
  nextTimeWrap: { flexDirection: 'row', alignItems: 'flex-end' },
  nextTime: { color: '#FFF9ED', fontSize: 32, fontWeight: '700', letterSpacing: -1 },
  nextTimePeriod: { color: '#B6D2CB', fontSize: 11, marginLeft: 4, marginBottom: 6 },
  progressTrack: { flex: 1, height: 5, backgroundColor: '#376762', borderRadius: 5, marginHorizontal: 13, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },
  sunsetText: { color: '#B6D2CB', fontSize: 10 },
  sectionHeader: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 25, marginBottom: 11 },
  sectionTitle: { fontSize: 18, fontWeight: '700', textAlign: 'right' },
  sectionAction: { fontSize: 12, fontWeight: '600' },
  prayerList: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  prayerRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 },
  prayerIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  prayerNameWrap: { flex: 1, marginLeft: 11 },
  prayerName: { fontSize: 16, fontWeight: '700', textAlign: 'left' },
  prayerEnglish: { fontSize: 11, marginTop: 2, textAlign: 'left' },
  prayerTime: { fontSize: 15, fontWeight: '600', marginRight: 15 },
  checkCircle: { width: 23, height: 23, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  quickGrid: { flexDirection: 'row', gap: 10 },
  quickCard: { flex: 1, minHeight: 148, borderRadius: 19, padding: 14, position: 'relative' },
  pressed: { opacity: 0.74, transform: [{ scale: 0.98 }] },
  quickIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  quickTitle: { fontSize: 15, fontWeight: '700', textAlign: 'right' },
  quickSubtitle: { fontSize: 11, marginTop: 4, textAlign: 'right' },
  quickArrow: { position: 'absolute', right: 13, bottom: 12, width: 27, height: 27, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quoteCard: { borderRadius: 18, padding: 16, marginTop: 14, minHeight: 106, justifyContent: 'center' },
  quoteMark: { color: '#F6C7B8', position: 'absolute', top: 3, left: 14, fontSize: 42, fontWeight: '700' },
  quoteText: { color: '#FFF9ED', fontSize: 20, fontWeight: '600', textAlign: 'right', marginTop: 4 },
});
