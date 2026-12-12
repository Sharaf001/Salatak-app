import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatGeocodedCity, MANUAL_CITIES, PRAYER_METHODS, type ManualCity, type PrayerId } from '@/hooks/usePrayerTimes';
import { useColors } from '@/hooks/useColors';
import { useSalatak, type ThemePreference } from '@/providers/SalatakProvider';
import { getStrings } from '@/data/strings';

const PRAYERS: PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const ENGLISH_CITY_LABELS: Record<string, string> = {
  beirut: 'Beirut, Lebanon',
  najaf: 'Najaf, Iraq',
  karbala: 'Karbala, Iraq',
  qom: 'Qom, Iran',
  mashhad: 'Mashhad, Iran',
  baghdad: 'Baghdad, Iraq',
  tehran: 'Tehran, Iran',
  'new-york': 'New York, United States',
  london: 'London, United Kingdom',
  toronto: 'Toronto, Canada',
  dubai: 'Dubai, United Arab Emirates',
  sydney: 'Sydney, Australia',
};
const PRIVACY_POLICY_URL = Constants.expoConfig?.extra?.privacyPolicyUrl as string | undefined;
const SUPPORT_EMAIL = Constants.expoConfig?.extra?.supportEmail as string | undefined;
const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

function getCityLabel(city: ManualCity, isArabic: boolean): string {
  if (isArabic) return `${city.name}، ${city.country}`;
  return ENGLISH_CITY_LABELS[city.id] ?? `${city.name}, ${city.country}`;
}

export default function SettingsScreen() {
  const colors = useColors();
  const state = useSalatak();
  const strings = getStrings(state.appLanguage);
  const isArabic = state.appLanguage === 'ar';
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<ManualCity[]>([]);
  const [leadText, setLeadText] = useState(String(state.notificationLeadMinutes));
  const searchQuery = search.trim().toLocaleLowerCase();

  useEffect(() => {
    const query = search.trim();
    if (!query) {
      setResults([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      Location.geocodeAsync(query).then((places) => {
        if (cancelled) return;
        Promise.all(places.map(async (place, index) => ({
          id: `settings-${place.latitude}-${place.longitude}-${index}`,
          ...formatGeocodedCity(
            await Location.reverseGeocodeAsync({ latitude: place.latitude, longitude: place.longitude })
              .then((addresses) => addresses[0] ?? {})
              .catch(() => ({})),
            query,
          ),
          latitude: place.latitude,
          longitude: place.longitude,
        }))).then((resolved) => {
          if (!cancelled) setResults(resolved);
        });
      }).catch(() => {
        if (!cancelled) setResults([]);
      });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  const presetCities = search.trim()
    ? MANUAL_CITIES.filter((city) => `${getCityLabel(city, isArabic)} ${city.name} ${city.country} ${city.id}`.toLocaleLowerCase().includes(searchQuery))
    : [];
  const cities = [...presetCities, ...results];
  const setLead = (value: string) => {
    const minutes = Number(value);
    if (!Number.isFinite(minutes)) {
      setLeadText(value);
      return;
    }
    const normalized = Math.max(0, Math.min(60, Math.trunc(minutes)));
    setLeadText(String(normalized));
    state.setNotificationLeadMinutes(normalized);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background, direction: isArabic ? 'rtl' : 'ltr' }]}>
      <ScrollView contentContainerStyle={[styles.content, { direction: isArabic ? 'rtl' : 'ltr' }]}>
        <Pressable onPress={() => router.back()} style={[styles.back, { direction: isArabic ? 'rtl' : 'ltr' }]}>
          <Feather name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} color={colors.deep} />
          <Text style={[styles.backText, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{strings.settings}</Text>
        </Pressable>
        <Section title={strings.language} colors={colors} isArabic={isArabic}>
          <Choice
            label={state.appLanguage === 'ar' ? strings.arabic : strings.english}
            value={state.appLanguage === 'ar' ? strings.english : strings.arabic}
            onPress={() => state.setAppLanguage(state.appLanguage === 'ar' ? 'en' : 'ar')}
            colors={colors}
            isArabic={isArabic}
          />
        </Section>
        <Section title={strings.prayer} colors={colors} isArabic={isArabic}>
          <Choice
            label={strings.calculationMethod}
            value={state.prayerMethod === 'tehran' ? (isArabic ? PRAYER_METHODS.tehran : 'Tehran') : (isArabic ? PRAYER_METHODS.qom : 'Qom')}
            onPress={() => state.setPrayerMethod(state.prayerMethod === 'tehran' ? 'qom' : 'tehran')}
            colors={colors}
            isArabic={isArabic}
          />
          <Choice
            label={strings.asrRule}
            value={state.asrMadhab === 'shafi' ? strings.shafiiRule : strings.hanafiRule}
            onPress={() => state.setAsrMadhab(state.asrMadhab === 'shafi' ? 'hanafi' : 'shafi')}
            colors={colors}
            isArabic={isArabic}
          />
          <Text style={[styles.hint, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>{strings.minuteAdjustments}</Text>
          {PRAYERS.map((id) => <Stepper key={id} label={strings.prayerNames[id]} value={state.prayerOffsets[id]} onChange={(value) => state.setPrayerOffset(id, value)} colors={colors} isArabic={isArabic} />)}
        </Section>
        <Section title={strings.location} colors={colors} isArabic={isArabic}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={strings.searchCity}
            placeholderTextColor={colors.mutedForeground}
            style={[styles.input, { color: colors.deep, borderColor: colors.border, textAlign: isArabic ? 'right' : 'left' }]}
          />
          {(search ? cities : MANUAL_CITIES.slice(0, 6)).map((city) => (
            <Choice
              key={city.id}
              label={getCityLabel(city, isArabic)}
              value={state.selectedCity?.id === city.id ? strings.selected : ''}
              onPress={() => { state.setSelectedCity(city); setSearch(''); }}
              colors={colors}
              isArabic={isArabic}
            />
          ))}
        </Section>
        <Section title={strings.hijriAndDisplay} colors={colors} isArabic={isArabic}>
          <Stepper label={strings.hijriOffset} value={state.hijriOffset} min={-2} max={2} onChange={state.setHijriOffset} colors={colors} isArabic={isArabic} />
          <Choice label={strings.timeFormat} value={state.timeFormat} onPress={() => state.setTimeFormat(state.timeFormat === '24h' ? '12h' : '24h')} colors={colors} isArabic={isArabic} />
          <Stepper label={strings.quranTextSize} value={state.quranTextSize} min={16} max={32} step={2} onChange={state.setQuranTextSize} colors={colors} isArabic={isArabic} />
          <ThemePicker value={state.themePreference} onChange={state.setThemePreference} colors={colors} isArabic={isArabic} strings={strings} />
        </Section>
        <Section title={strings.alerts} colors={colors} isArabic={isArabic}>
          {PRAYERS.map((id) => <Toggle key={id} label={strings.prayerNames[id]} value={state.prayerNotifications[id]} onChange={(value) => state.setPrayerNotification(id, value)} colors={colors} isArabic={isArabic} />)}
          <View style={[styles.row, { direction: isArabic ? 'rtl' : 'ltr' }]}>
            <Text style={[styles.label, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{strings.minutesBefore}</Text>
            <TextInput keyboardType="number-pad" value={leadText} onChangeText={setLead} style={[styles.numberInput, { color: colors.deep, borderColor: colors.border }]} />
          </View>
        </Section>
        <Section title={strings.aboutApp} colors={colors} isArabic={isArabic}>
          <Text style={[styles.about, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>{strings.appDescription}</Text>
          <Text style={[styles.about, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>{strings.hijriApproximation}</Text>
          <Text style={[styles.about, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>{strings.version} {APP_VERSION}</Text>
          {PRIVACY_POLICY_URL && <Choice
            label={strings.privacyPolicy}
            value={strings.open}
            onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
            colors={colors}
            isArabic={isArabic}
          />}
          {SUPPORT_EMAIL && <Choice label={strings.support} value={SUPPORT_EMAIL} onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} colors={colors} isArabic={isArabic} />}
          {SUPPORT_EMAIL && <Choice
            label={strings.reportContentError}
            value={strings.createMessage}
            onPress={() => {
              const subject = encodeURIComponent('Salatak content error report');
              const body = encodeURIComponent(`Please describe the content error:\n\nScreen:\nVerse or text:\nSuggested correction:\n`);
              void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`);
            }}
            colors={colors}
            isArabic={isArabic}
          />}
          <Choice label={strings.wallpaperLicenses} value={strings.view} onPress={() => router.push('/wallpaper-credits')} colors={colors} isArabic={isArabic} />
          <Pressable onPress={() => Alert.alert(strings.resetSettings, strings.resetConfirmation, [{ text: strings.cancel, style: 'cancel' }, { text: strings.reset, style: 'destructive', onPress: state.resetSettings }])}>
            <Text style={[styles.reset, { color: colors.primary, textAlign: isArabic ? 'right' : 'left' }]}>{strings.resetSettings}</Text>
          </Pressable>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, colors, children, isArabic }: { title: string; colors: ReturnType<typeof useColors>; children: React.ReactNode; isArabic: boolean }) {
  return (
    <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, direction: isArabic ? 'rtl' : 'ltr' }]}>
      <Text style={[styles.sectionTitle, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{title}</Text>
      {children}
    </View>
  );
}

function Choice({ label, value, onPress, colors, isArabic }: { label: string; value: string; onPress: () => void; colors: ReturnType<typeof useColors>; isArabic: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.row, { borderBottomColor: colors.border, direction: isArabic ? 'rtl' : 'ltr' }]}>
      <Text style={[styles.label, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.primary, textAlign: isArabic ? 'left' : 'right' }]}>{value}</Text>
    </Pressable>
  );
}

function Toggle({ label, value, onChange, colors, isArabic }: { label: string; value: boolean; onChange: (value: boolean) => void; colors: ReturnType<typeof useColors>; isArabic: boolean }) {
  return (
    <View style={[styles.row, { borderBottomColor: colors.border, direction: isArabic ? 'rtl' : 'ltr' }]}>
      <Text style={[styles.label, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: colors.border, true: colors.primary }} />
    </View>
  );
}

function Stepper({ label, value, onChange, colors, isArabic, min = -30, max = 30, step = 1 }: { label: string; value: number; onChange: (value: number) => void; colors: ReturnType<typeof useColors>; isArabic: boolean; min?: number; max?: number; step?: number }) {
  return (
    <View style={[styles.row, { borderBottomColor: colors.border, direction: isArabic ? 'rtl' : 'ltr' }]}>
      <Text style={[styles.label, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{label}</Text>
      <View style={[styles.stepper, { direction: isArabic ? 'rtl' : 'ltr' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={isArabic ? 'زيادة' : 'Increase'} onPress={() => onChange(Math.min(max, value + step))}>
          <Text style={[styles.step, { color: colors.primary }]}>+</Text>
        </Pressable>
        <Text style={[styles.value, { color: colors.deep }]}>{value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={isArabic ? 'تقليل' : 'Decrease'} onPress={() => onChange(Math.max(min, value - step))}>
          <Text style={[styles.step, { color: colors.primary }]}>−</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ThemePicker({ value, onChange, colors, isArabic, strings }: {
  value: ThemePreference;
  onChange: (preference: ThemePreference) => void;
  colors: ReturnType<typeof useColors>;
  isArabic: boolean;
  strings: ReturnType<typeof getStrings>;
}) {
  const options: Array<{ value: ThemePreference; label: string }> = [
    { value: 'system', label: strings.systemAppearance },
    { value: 'light', label: strings.lightAppearance },
    { value: 'dark', label: strings.darkAppearance },
  ];

  return (
    <View style={[styles.themeControl, { borderBottomColor: colors.border, direction: isArabic ? 'rtl' : 'ltr' }]}>
      <Text style={[styles.label, { color: colors.deep, textAlign: isArabic ? 'right' : 'left' }]}>{strings.appearance}</Text>
      <View style={[styles.themeOptions, { direction: isArabic ? 'rtl' : 'ltr' }]}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={[
                styles.themeOption,
                {
                  backgroundColor: selected ? colors.primary : colors.secondary,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.themeOptionText, { color: selected ? colors.white : colors.deepMuted }]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 18, paddingBottom: 40 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  backText: { fontSize: 24, fontWeight: '700' },
  section: { borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 14 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 5 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  label: { fontSize: 14, fontWeight: '600', flex: 1 },
  value: { fontSize: 13, fontWeight: '600' },
  hint: { fontSize: 11, paddingVertical: 8 },
  input: { borderWidth: 1, borderRadius: 10, padding: 10, marginVertical: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  step: { fontSize: 23, fontWeight: '700' },
  numberInput: { borderWidth: 1, borderRadius: 8, width: 65, padding: 7, textAlign: 'center' },
  about: { fontSize: 12, paddingVertical: 5 },
  reset: { fontSize: 13, fontWeight: '700', paddingTop: 12 },
  themeControl: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  themeOptions: { flexDirection: 'row', gap: 6 },
  themeOption: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 1, borderRadius: 10 },
  themeOptionText: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
