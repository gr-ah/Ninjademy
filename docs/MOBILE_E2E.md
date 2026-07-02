# Mobile E2E Setup

## Prerequisites (one-time)

```bash
brew install --cask temurin@21       # Java 21 LTS — required by Maestro AND Android builds
                                     # Java 26+ breaks Gradle 8.x / React Native's Gradle plugin
                                     # (JvmVendorSpec.IBM_SEMERU removed in Gradle 9).
                                     # If your default Java is newer: export JAVA_HOME=$(/usr/libexec/java_home -v 21)
curl -Ls "https://get.maestro.mobile.dev" | bash   # Maestro CLI → ~/.maestro/bin
```

Restart your shell so `~/.maestro/bin` is on `$PATH`.

## Per-run requirements

- **iOS**: booted simulator + app installed (`npx expo run:ios --configuration Release --no-bundler` from `apps/mobile`)
- **Android**: running emulator + app installed with the emulator host gateway URL baked in:
  ```bash
  JAVA_HOME=$(/usr/libexec/java_home -v 21) EXPO_PUBLIC_API_URL=http://10.0.2.2:3000 npx expo run:android --variant release --no-bundler
  ```
  `10.0.2.2` is the Android emulator's built-in alias for the host's localhost. `adb reverse` is NOT used — on API 34, SELinux (enforcing) blocks `untrusted_app` processes from connecting to adbd's reverse sockets.
- **Web dev server** on port 3000 — game flow calls the web API (`npm run dev:web` from repo root)

## Environment variables

Set in `apps/web/.env.local` (not the mobile env):
- `EXPO_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TEST_USER_EMAIL_MOBILE`

## Running tests

```bash
cd apps/mobile
npm run test:e2e:auth          # authenticated flows only: dashboard + game
npm run test:e2e               # full suite — all 4 flows; clearState flows run last
                               # so they don't wipe the injected session
npm run test:e2e:student-auth  # unauthenticated: Student-tab signup, signin, under-13 consent capture
```

> **Don't run Maestro and Playwright concurrently** — they share the mobile test user and will corrupt each other's game-session state.

### Targeting a different simulator

The iOS scripts default to a pinned simulator UDID. On a machine without that
device, set `SIMULATOR_UDID` to a booted simulator's UDID — the auth-setup
helpers and the `maestro --udid` target both honor it:

```bash
SIMULATOR_UDID=$(xcrun simctl list devices booted | grep -oE '[0-9A-F-]{36}' | head -1) npm run test:e2e
```

## Running Android tests

Android E2E uses the `Pixel_8` AVD (API 34, 4 KB page-size system image — `google_apis;arm64-v8a`), which is already created. The `android-37/google_apis_playstore_ps16k` image (16 KB pages) is incompatible with React Native 0.76 and must not be used.

```bash
# Boot the emulator (if not already running):
~/Library/Android/sdk/emulator/emulator -avd Pixel_8 -no-audio -no-boot-anim &
# wait for boot, then rebuild and run:
JAVA_HOME=$(/usr/libexec/java_home -v 21) EXPO_PUBLIC_API_URL=http://10.0.2.2:3000 npx expo run:android --variant release --no-bundler
cd apps/mobile && npm run test:e2e:android
```

**Note**: `maestro` defaults to the connected Android device when both an emulator and an iOS simulator are running. The `test:e2e:android` script targets Android via the `maestro test` command without `--udid` (iOS scripts use `--udid` to disambiguate).
