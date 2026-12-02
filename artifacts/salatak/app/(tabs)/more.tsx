import { Feather, Ionicons } from '@expo/vector-icons';
import { Href, router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useSalatak } from '@/providers/SalatakProvider';
import { notificationsSupported } from '@/hooks/usePrayerNotifications';
import { formatGeocodedCity, MANUAL_CITIES, PRAYER_METHODS, type ManualCity, type PrayerMethod } from '@/hooks/usePrayerTimes';

function ToolRow({
  icon,
  title,
  subtitle,
  onPress,
  accent,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  subtitle: string;
  onPress?: () => void;
  accent?: string;
}) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.toolRow, { borderBottomColor: colors.border }, pressed && { opacity: 0.7 }]}>
      <View style={[styles.toolIcon, { backgroundColor: accent ?? colors.secondary }]}><Feather name={icon} size={18} color={accent ? colors.accentForeground : colors.primary} /></View>
      <View style={styles.toolCopy}><Text style={[styles.toolTitle, { color: colors.deep }]}>{title}</Text><Text style={[styles.toolSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text></View>
      <Feather name="chevron-left" size={17} color={colors.mutedForeground} />
    </Pressable>
  );
}

export default function MoreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { rakahCount, incrementRakah, resetRakah, bookmarks, notificationsEnabled, toggleNotifications, selectedCity, setSelectedCity, prayerMethod, setPrayerMethod } = useSalatak();
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [methodPickerOpen, setMethodPickerOpen] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [geocodedCities, setGeocodedCities] = useState<ManualCity[]>([]);
  const [citySearchLoading, setCitySearchLoading] = useState(false);
  const [citySearchError, setCitySearchError] = useState<string | null>(null);

  useEffect(() => {
    if (!cityPickerOpen) return undefined;
    const query = citySearch.trim();
    if (!query) {
      setGeocodedCities([]);
      setCitySearchError(null);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setCitySearchLoading(true);
      setCitySearchError(null);
      Location.geocodeAsync(query)
        .then((places) => {
          if (cancelled) return;
          const results = places
            .filter((place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude))
            .map(async (place, index) => ({
              id: `search-${place.latitude}-${place.longitude}-${index}`,
              ...formatGeocodedCity(
                await Location.reverseGeocodeAsync({ latitude: place.latitude, longitude: place.longitude })
                  .then((addresses) => addresses[0] ?? {})
                  .catch(() => ({})),
                query,
              ),
              latitude: place.latitude,
              longitude: place.longitude,
            }));
          Promise.all(results).then((resolved) => {
            if (!cancelled) setGeocodedCities(resolved);
          });
        })
        .catch(() => {
          if (!cancelled) setCitySearchError('تعذر العثور على هذا الموقع');
        })
        .finally(() => {
          if (!cancelled) setCitySearchLoading(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cityPickerOpen, citySearch]);

  const normalizedSearch = citySearch.trim().toLocaleLowerCase();
  const visibleCities = normalizedSearch
    ? MANUAL_CITIES.filter((city) => `${city.name} ${city.country} ${city.id}`.toLocaleLowerCase().includes(normalizedSearch))
    : MANUAL_CITIES;
  const cityResults = [...visibleCities, ...geocodedCities.filter((city) => !visibleCities.some((item) => item.id === city.id))];

  const countRakah = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    incrementRakah();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.deepMuted }]}>كل ما تحتاجه</Text>
            <Text style={[styles.title, { color: colors.deep }]}>المزيد</Text>
          </View>
          <View style={[styles.headerIcon, { backgroundColor: colors.secondary }]}><Feather name="grid" size={19} color={colors.primary} /></View>
        </View>

        <View style={[styles.profileCard, { backgroundColor: colors.strongSurface }]}>
          <View style={[styles.profileMark, { backgroundColor: '#2A6761' }]}><Text style={styles.profileLetter}>ص</Text></View>
          <View style={styles.profileCopy}><Text style={styles.profileTitle}>صلاتك</Text><Text style={styles.profileSubtitle}>رفيقك لكل صلاة وذكر</Text></View>
          <Feather name="settings" size={19} color="#B6D2CB" />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.deep }]}>أدوات العبادة</Text>
        <View style={[styles.toolGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ToolRow icon="calendar" title="التقويم الهجري" subtitle="عرض الشهر وأيامه" accent="#F3E5C5" onPress={() => router.push('/hijri-calendar' as Href)} />
          <ToolRow icon="hash" title="عداد الركعات" subtitle={`${rakahCount} ركعات مسجلة اليوم`} onPress={countRakah} />
          <ToolRow icon="bookmark" title="المحفوظات" subtitle={`${bookmarks.length} عناصر محفوظة`} onPress={() => router.push('/bookmarks' as Href)} />
          <ToolRow icon="compass" title="اتجاه القبلة" subtitle="اضبط موقعك لمعرفة الاتجاه" onPress={() => router.push('/qibla' as Href)} />
          <ToolRow icon="settings" title="الإعدادات" subtitle="طريقة الحساب والعرض والتنبيهات" onPress={() => router.push('/settings' as Href)} />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.deep, marginTop: 25 }]}>المميزات</Text>
        <View style={[styles.toolGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ToolRow icon="book-open" title="دليل الصلوات" subtitle="صلاة الآيات وصلاة الليل خطوة بخطوة" onPress={() => router.push('/salah-guides' as Href)} />
          <ToolRow icon="sun" title="الأذكار" subtitle="أذكار الصباح والمساء والتسبيحات" onPress={() => router.push('/azkar')} />
          <ToolRow icon="circle" title="المسبحة" subtitle="عداد إلكتروني لتسبيحة الزهراء والتسبيح المفتوح" onPress={() => router.push('/tasbih')} />
          <ToolRow icon="book-open" title="الزيارات" subtitle="زيارات الأئمة العامة وزيارات أيام الأسبوع" onPress={() => router.push('/ziyarat')} />
          <ToolRow icon="image" title="الخلفيات" subtitle="خلفيات هاتف بجودة عالية للمراقد والمناسبات" onPress={() => router.push('/wallpapers')} />
        </View>

        <View style={[styles.counterCard, { backgroundColor: colors.secondary }]}>
          <View style={styles.counterTop}>
            <View><Text style={[styles.counterLabel, { color: colors.deepMuted }]}>عداد الركعات</Text><Text style={[styles.counterTitle, { color: colors.deep }]}>سجّل صلاتك بهدوء</Text></View>
            <View style={[styles.counterNumber, { backgroundColor: colors.card }]}><Text style={[styles.counterNumberText, { color: colors.primary }]}>{rakahCount}</Text></View>
          </View>
          <View style={styles.counterActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="تصفير عداد الركعات" onPress={resetRakah} style={[styles.resetButton, { borderColor: colors.deepMuted }]}><Text style={[styles.resetText, { color: colors.deepMuted }]}>تصفير</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="إضافة ركعة" onPress={countRakah} style={[styles.addButton, { backgroundColor: colors.primary }]}><Feather name="plus" size={18} color={colors.white} /><Text style={styles.addText}>أضف ركعة</Text></Pressable>
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.deep, marginTop: 25 }]}>الإعدادات</Text>
        <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="تفعيل تنبيهات الصلاة"
            onPress={() => {
              if (!notificationsSupported) {
                Alert.alert('يتطلب بناء تطوير', 'تنبيهات الصلاة لا تعمل داخل Expo Go على أندرويد. ثبّت نسخة development أو production مبنية عبر EAS، ثم افتح التطبيق من جديد.');
                return;
              }
              void Haptics.selectionAsync();
              toggleNotifications();
            }}
            style={styles.settingRow}
          >
            <View style={[styles.settingIcon, { backgroundColor: colors.secondary }]}><Ionicons name="notifications-outline" size={18} color={colors.primary} /></View>
            <Text style={[styles.settingText, { color: colors.deep }]}>تنبيهات الصلاة</Text>
            <View style={[styles.statusPill, { backgroundColor: !notificationsSupported ? '#F1E5E5' : notificationsEnabled ? '#E4EEE9' : '#F1E5E5' }]}>
              <Text style={[styles.statusText, { color: !notificationsSupported ? colors.mutedForeground : notificationsEnabled ? colors.success : colors.mutedForeground }]}>
                {!notificationsSupported ? 'غير متاحة' : notificationsEnabled ? 'مفعّلة' : 'متوقفة'}
              </Text>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="اختيار الموقع أو المدينة" onPress={() => { setCitySearch(''); setCityPickerOpen(true); }} style={styles.settingRow}>
            <View style={[styles.settingIcon, { backgroundColor: colors.secondary }]}><Feather name="map-pin" size={17} color={colors.primary} /></View>
            <View style={styles.locationCopy}><Text style={[styles.settingText, { color: colors.deep }]}>الموقع</Text><Text style={[styles.settingValue, { color: colors.mutedForeground }]}>{selectedCity ? `${selectedCity.name}، ${selectedCity.country}` : 'موقع الجهاز'}</Text></View>
            <Feather name="chevron-left" size={17} color={colors.mutedForeground} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="اختيار طريقة حساب أوقات الصلاة" onPress={() => setMethodPickerOpen(true)} style={styles.settingRow}>
            <View style={[styles.settingIcon, { backgroundColor: colors.secondary }]}><Feather name="sliders" size={17} color={colors.primary} /></View>
            <View style={styles.locationCopy}><Text style={[styles.settingText, { color: colors.deep }]}>طريقة الحساب</Text><Text style={[styles.settingValue, { color: colors.mutedForeground }]}>{PRAYER_METHODS[prayerMethod]}</Text></View>
            <Feather name="chevron-left" size={17} color={colors.mutedForeground} />
          </Pressable>
        </View>
      </ScrollView>
      <Modal visible={cityPickerOpen} transparent animationType="slide" onRequestClose={() => setCityPickerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.deep }]}>اختر مدينتك</Text>
            <Text style={[styles.modalSubtitle, { color: colors.mutedForeground }]}>تُستخدم المدينة للحساب عند تعذر الوصول إلى موقعك.</Text>
            <TextInput
              accessibilityLabel="البحث عن مدينة"
              placeholder="ابحث عن مدينة"
              placeholderTextColor={colors.mutedForeground}
              value={citySearch}
              onChangeText={setCitySearch}
              style={[styles.citySearch, { color: colors.deep, borderColor: colors.border }]}
            />
            {citySearchLoading ? <ActivityIndicator color={colors.primary} style={styles.searchIndicator} /> : null}
            {citySearchError ? <Text style={[styles.searchError, { color: colors.mutedForeground }]}>{citySearchError}</Text> : null}
            {cityResults.map((city) => (
              <Pressable key={city.id} onPress={() => { setSelectedCity(city); setCityPickerOpen(false); }} style={[styles.cityRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.cityText, { color: colors.deep }]}>{city.name}، {city.country}</Text>
                {selectedCity?.id === city.id && <Feather name="check" size={17} color={colors.primary} />}
              </Pressable>
            ))}
            {!citySearchLoading && citySearch.length > 0 && cityResults.length === 0 ? <Text style={[styles.searchError, { color: colors.mutedForeground }]}>لا توجد نتائج</Text> : null}
            <Pressable onPress={() => setCityPickerOpen(false)} style={styles.cancelButton}><Text style={[styles.cancelText, { color: colors.primary }]}>إلغاء</Text></Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={methodPickerOpen} transparent animationType="slide" onRequestClose={() => setMethodPickerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.deep }]}>اختر طريقة الحساب</Text>
            {(Object.keys(PRAYER_METHODS) as PrayerMethod[]).map((method) => (
              <Pressable key={method} onPress={() => { setPrayerMethod(method); setMethodPickerOpen(false); }} style={[styles.cityRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.cityText, { color: colors.deep }]}>{PRAYER_METHODS[method]}</Text>
                {prayerMethod === method && <Feather name="check" size={17} color={colors.primary} />}
              </Pressable>
            ))}
            <Pressable onPress={() => setMethodPickerOpen(false)} style={styles.cancelButton}><Text style={[styles.cancelText, { color: colors.primary }]}>إلغاء</Text></Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14 },
  header: { direction: 'ltr', flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  eyebrow: { textAlign: 'right', fontSize: 12 },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'right', marginTop: 6 },
  headerIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  profileCard: { borderRadius: 20, padding: 17, flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  profileMark: { width: 47, height: 47, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  profileLetter: { color: '#E8C77D', fontSize: 22, fontWeight: '700' },
  profileCopy: { flex: 1, marginLeft: 12 },
  profileTitle: { color: '#FFF9ED', fontSize: 17, fontWeight: '700', textAlign: 'left' },
  profileSubtitle: { color: '#B6D2CB', fontSize: 11, marginTop: 3, textAlign: 'left' },
  sectionTitle: { fontSize: 18, fontWeight: '700', textAlign: 'right', marginBottom: 10 },
  toolGroup: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  toolRow: { minHeight: 65, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  toolIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  toolCopy: { flex: 1, marginLeft: 11 },
  toolTitle: { fontSize: 14, fontWeight: '700', textAlign: 'left' },
  toolSubtitle: { fontSize: 10, marginTop: 3, textAlign: 'left' },
  counterCard: { borderRadius: 19, padding: 15, marginTop: 14 },
  counterTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counterLabel: { fontSize: 11, textAlign: 'left' },
  counterTitle: { fontSize: 16, fontWeight: '700', textAlign: 'left', marginTop: 4 },
  counterNumber: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  counterNumberText: { fontSize: 23, fontWeight: '700' },
  counterActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 9, marginTop: 15 },
  resetButton: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  resetText: { fontSize: 11, fontWeight: '600' },
  addButton: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 5 },
  addText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  settingsCard: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  settingRow: { minHeight: 60, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', borderBottomColor: '#D8DED7', borderBottomWidth: StyleSheet.hairlineWidth },
  settingIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  settingText: { flex: 1, fontSize: 14, fontWeight: '600', marginLeft: 11, textAlign: 'left' },
  statusPill: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5 },
  statusText: { fontSize: 10, fontWeight: '700' },
  settingValue: { fontSize: 11 },
  locationCopy: { flex: 1 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 35 },
  modalTitle: { fontSize: 20, fontWeight: '700', textAlign: 'right' },
  modalSubtitle: { fontSize: 12, textAlign: 'right', marginTop: 6, marginBottom: 12 },
  citySearch: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, textAlign: 'right', marginBottom: 8 },
  searchIndicator: { marginVertical: 8 },
  searchError: { fontSize: 12, textAlign: 'right', paddingVertical: 8 },
  cityRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  cityText: { fontSize: 15, textAlign: 'right' },
  cancelButton: { alignItems: 'center', paddingTop: 18 },
  cancelText: { fontSize: 15, fontWeight: '700' },
});