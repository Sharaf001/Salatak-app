# Release checklist

## Automated gates

- [x] Typecheck
- [x] Tests
- [x] `expo-doctor`
- [ ] `expo install --check`
- [ ] Preview EAS build succeeds
- [ ] Every content/image/audio row in `CONTENT_LOG.md` has a named reviewer,
  ISO-8601 review date, and `Approved` status
- [ ] Preview-channel EAS Update deployed and smoke-tested before production
- [ ] Store screenshots and Arabic/English descriptions prepared
- [x] Public HTTPS privacy-policy page is hosted independently of this
  repository and reachable without sign-in:
  https://salatak-prayer-times-privacy.expo.app
- [x] The privacy-policy URL is accessible inside the app
- [ ] Enter `https://salatak-prayer-times-privacy.expo.app` in both store
  consoles
- [ ] Store listing includes privacy labels, age rating, screenshots, and
  Arabic/English descriptions
- [ ] Record the release bundle size and compare it with the baseline in
  `CONTENT_LOG.md`

## Device matrix

Install the preview build on real physical devices and test in light and dark
mode on:

- [ ] iOS 26 device
- [ ] Older supported iPhone
- [ ] Low-end Android phone (keep this device for the blur/performance check)
- [ ] Arabic-language phone
- [ ] English-language phone

Do not substitute simulators or emulators for the release device pass. The
device matrix must be repeated for each release, including dark mode.

On real devices, verify:

- [ ] Confirm Mushaf page numbers and previous/next arrows remain sequential
  and correct on both Arabic- and English-language phones, including rapid
  backward navigation.
- [ ] Prayer notifications arrive at the scheduled time in an installed
  development or preview build. Android Expo Go does not include the native
  notifications module, so its “not available” message is expected.
- [x] Foreground location permission works and location-based prayer times
  update correctly.
- [x] Qibla direction and compass calibration work in multiple locations.
- [x] Quran audio continues when the screen is locked, including pause/resume
  from the lock screen.
- [x] Wallpaper saving works on Android through the system folder picker and
  on iOS through photo-library saving.
- [x] City search, Hijri offset, and settings validation work.

## Tab bar validation

- [ ] Verify the classic Android tab bar blur on a low-end Android phone.
- [ ] Verify iOS 26 uses native tabs with Liquid Glass on an iOS 26 device.
- [ ] Verify older iOS and Android use the classic tab layout and consistent
  Feather icons.

## Accessibility validation

Run a screen-reader pass on real devices with large text sizes enabled:

- [ ] VoiceOver on an iOS device
- [ ] TalkBack on an Android device
- [ ] Large text/dynamic type on iOS, including the largest practical size
- [ ] Largest supported font/display size on Android
- [ ] Verify every primary action has a meaningful spoken label and focus
  order, including prayer ticks, audio controls, tabs, settings, and links.
- [ ] Verify text remains readable, controls remain reachable, and no content
  is clipped or hidden at large sizes.

## Store disclosures

- [ ] Apple privacy labels include location, notifications, photo-library
  saving, third-party audio streaming, crash diagnostics, and optional API
  requests as applicable.
- [ ] Google Play Data Safety answers include crash diagnostics and match the
  same behavior.
- [ ] Recheck `PRIVACY.md` and `SOURCES.md`.
- [x] No Dua recordings are shipped or exposed in the app; see `SOURCES.md`.
- [ ] Confirm Quran audio has a documented commercial redistribution license
  or disable Quran streaming before release.
- [ ] Confirm Neon password rotation, automated backups, and a recent restore
  drill against an isolated restore target.
- [ ] Confirm the Neon password was rotated after the restore drill and the
  deployment secret was updated.
- [ ] Configure Sentry in EAS with `SENTRY_ORG`, `SENTRY_PROJECT`,
  `SENTRY_AUTH_TOKEN`, and `EXPO_PUBLIC_SENTRY_DSN`; confirm source maps
  uploaded. If source-map upload must be deferred, set
  `SENTRY_DISABLE_AUTO_UPLOAD=true` in EAS and document that crash reports
  will not have readable source locations until upload is restored.
- [ ] Trigger a non-production test crash and verify it arrives in Sentry with
  readable source locations.
- [ ] Confirm API uptime alerts and EAS credential backups are active.
- [ ] Run `eas init` while authenticated to link the Expo project, then set
  `EXPO_PUBLIC_EAS_PROJECT_ID` in the EAS build/update environment. Verify
  `expo config --type public` contains the matching `extra.eas.projectId` and
  `updates.url`.

## Merge protection

- [ ] GitHub `main` branch protection requires the
  `Salatak checks / typecheck-and-test` CI check to pass before merging.
- [ ] Require pull requests and dismiss stale approvals when repository policy
  allows.
