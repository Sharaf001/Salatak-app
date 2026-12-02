import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo';
import { Alert, AppState, Platform } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import type { PrayerId, PrayerMethod } from './usePrayerTimes';
import { computePrayerTimes } from './usePrayerTimes';
import { Coordinates } from 'adhan';

/**
 * expo-notifications' Android implementation is not available at all when
 * running inside Expo Go from SDK 53 onward (only in a development build /
 * standalone app). Attempting to touch the module in that environment
 * throws and can crash the whole bundle, so every real usage of the module
 * — including setNotificationHandler — is loaded lazily and only after this
 * check passes.
 *
 * Note: we check `appOwnership === 'expo'` specifically (not
 * `executionEnvironment === 'storeClient'`), because that broader check also
 * matches legitimate development-client builds, which DO support
 * notifications — only classic Expo Go doesn't.
 */
const isExpoGo =
  Constants.appOwnership === 'expo' ||
  Constants.executionEnvironment === 'storeClient';
const hasNotificationsNativeModule =
  Platform.OS !== 'android' ||
  Boolean(requireOptionalNativeModule('ExpoTopicSubscriptionModule'));
const notificationsUnavailableInCurrentBuild =
  Platform.OS === 'web' ||
  (Platform.OS === 'android' && isExpoGo) ||
  !hasNotificationsNativeModule;

const PRAYER_LABELS: Record<PrayerId, string> = {
  fajr: 'حان الآن وقت صلاة الفجر',
  dhuhr: 'حان الآن وقت صلاة الظهر',
  asr: 'حان الآن وقت صلاة العصر',
  maghrib: 'حان الآن وقت صلاة المغرب',
  isha: 'حان الآن وقت صلاة العشاء',
};
const PRAYER_ORDER: PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const NOTIFICATION_KIND = 'salatak-prayer';

/**
 * Whether this build can actually schedule notifications. The "More" screen
 * uses this to tell the person why the toggle isn't doing anything, instead
 * of silently failing, when running inside Expo Go.
 */
export const notificationsSupported = !notificationsUnavailableInCurrentBuild;

/**
 * Schedules local notifications for the next seven days. Cancels everything if
 * `enabled` is false, and re-schedules from scratch whenever coordinates or
 * the enabled flag change, so it never double-books notifications.
 *
 * No-ops entirely inside Expo Go on Android, where the notifications module
 * isn't available (a development build is required there) — see
 * notificationsSupported above.
 */
export function usePrayerNotifications(
  coords: { latitude: number; longitude: number } | null,
  enabled: boolean,
  today: Record<PrayerId, Date> | null,
  method: PrayerMethod,
  asrMadhab: 'shafi' | 'hanafi',
  offsets: Partial<Record<PrayerId, number>>,
  prayerNotifications: Record<PrayerId, boolean>,
  leadMinutes: number,
) {
  const todayRef = useRef(today);
  const permissionWarningShown = useRef(false);
  const scheduleWarningShown = useRef(false);
  const [foregroundVersion, setForegroundVersion] = useState(0);
  const todayPrayerTimesKey = today
    ? PRAYER_ORDER.map((id) => today[id].getTime()).join(':')
    : null;
  todayRef.current = today;

  useEffect(() => {
    if (notificationsUnavailableInCurrentBuild) return;

    // Loaded lazily (only once we know we're not in Expo Go) so importing
    // this hook never touches the native module in an unsupported environment.
    let loadedNotifications:
      | (typeof import('expo-notifications') & { default?: typeof import('expo-notifications') })
      | undefined;
    try {
      loadedNotifications = require('expo-notifications');
    } catch (error) {
      console.warn('Prayer notifications are unavailable in this client:', error);
      return undefined;
    }
    const Notifications = loadedNotifications?.default ?? loadedNotifications;
    if (!Notifications || typeof Notifications.setNotificationHandler !== 'function') {
      console.warn('Prayer notifications are unavailable in this build.');
      return undefined;
    }
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    let cancelled = false;
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setForegroundVersion((version) => version + 1);
      }
    });

    if (!enabled || !coords || !today) {
      void cancelPrayerNotifications(Notifications).catch((error) => {
        console.warn('Prayer notifications could not be cancelled:', error);
      });
      return () => {
        cancelled = true;
        appStateSubscription.remove();
      };
    }

    (async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('prayer-times', {
            name: 'مواقيت الصلاة',
            importance: Notifications.AndroidImportance.HIGH,
            sound: 'default',
            vibrationPattern: [0, 250, 250, 250],
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          });
        }
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== 'granted' || cancelled) {
          await cancelPrayerNotifications(Notifications);
          if (status !== 'granted' && !cancelled && !permissionWarningShown.current) {
            permissionWarningShown.current = true;
            Alert.alert(
              'تنبيهات الصلاة متوقفة',
              'اسمح للتطبيق بإرسال الإشعارات من إعدادات الجهاز لتلقي تنبيهات الصلاة.',
            );
          }
          return;
        }
        permissionWarningShown.current = false;

        await cancelPrayerNotifications(Notifications);
        const now = new Date();
        const currentToday = todayRef.current;
        if (!currentToday) return;
        const coordinates = new Coordinates(coords.latitude, coords.longitude);
        const upcoming: { id: PrayerId; time: Date }[] = PRAYER_ORDER
          .map((id) => ({ id, time: currentToday[id] }))
          .filter((p) => p.time.getTime() > now.getTime());
        for (let offset = 1; offset <= 7; offset += 1) {
          const date = new Date(now);
          date.setDate(date.getDate() + offset);
          const prayerTimes = computePrayerTimes(coordinates, date, method, asrMadhab, offsets);
          for (const prayer of PRAYER_ORDER) {
            upcoming.push({ id: prayer, time: prayerTimes[prayer] });
          }
        }

        const nowWithLead = Date.now() + leadMinutes * 60_000;
        for (const prayer of upcoming.filter(({ id, time }) => prayerNotifications[id] && time.getTime() > nowWithLead)) {
          if (cancelled) return;
          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'صلاتك',
              body: PRAYER_LABELS[prayer.id],
              sound: true,
              data: { kind: NOTIFICATION_KIND },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(prayer.time.getTime() - leadMinutes * 60_000),
              ...(Platform.OS === 'android' ? { channelId: 'prayer-times' } : {}),
            },
          });
        }

        if (!cancelled) {
          scheduleWarningShown.current = false;
        }
      } catch (error) {
        console.warn('Prayer notification scheduling failed:', error);
        if (!cancelled && !scheduleWarningShown.current) {
          scheduleWarningShown.current = true;
          Alert.alert(
            'تعذّر تفعيل تنبيهات الصلاة',
            'تعذّر جدولة التنبيهات. تحقق من أذونات الإشعارات وإعدادات الجهاز ثم حاول مرة أخرى.',
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      appStateSubscription.remove();
    };
  }, [coords?.latitude, coords?.longitude, enabled, method, asrMadhab, offsets, prayerNotifications, leadMinutes, foregroundVersion, todayPrayerTimesKey]);
}

async function cancelPrayerNotifications(Notifications: typeof import('expo-notifications')) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content.data && (item.content.data as { kind?: string }).kind === NOTIFICATION_KIND)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
}
