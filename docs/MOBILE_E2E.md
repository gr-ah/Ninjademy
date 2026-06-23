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
npm run test:e2e:auth   # authenticated flows only: dashboard + game
npm run test:e2e        # full suite — all 4 flows; clearState flows run last
                        # so they don't wipe the injected session
```

> **Don't run Maestro and Playwright concurrently** — they share the mobile test user and will corrupt each other's game-session state.

## Known limitations

### Android: 16 KB page size incompatibility

The only installed Android system image (`android-37.0/google_apis_playstore_ps16k`) uses a 16 KB memory page size, which Android 15+ enforces strictly. React Native 0.76's native libraries are not compiled with 16 KB alignment, so the app is blocked from launching on this emulator.

**Current workaround**: Android E2E tests are blocked until one of the items below is completed.

**TODO — fix 16 KB alignment (pick one):**

- [ ] **Install a 4 KB page-size AVD** (quickest unblock)
  1. In Android Studio → Settings → Android SDK → **SDK Tools** tab: install **Android SDK Command-Line Tools (latest)**
  2. In **SDK Platforms** tab: expand **Android 14 (API 34)** and check **Google APIs ARM 64 v8a System Image**
  3. Then create the AVD and run tests:
  ```bash
  avdmanager create avd -n Pixel_8 -k "system-images;android-34;google_apis;arm64-v8a" -d "pixel_8"
  ~/Library/Android/sdk/emulator/emulator -avd Pixel_8 -no-audio -no-boot-anim &
  # wait for boot, then:
  JAVA_HOME=$(/usr/libexec/java_home -v 21) npx expo run:android --no-bundler  # from apps/mobile
  cd apps/mobile && npm run test:e2e:android
  ```

- [ ] **Upgrade to Expo SDK 53+** — which ships React Native 0.77+ with native 16 KB alignment support out of the box.

- [ ] **Add linker flag manually (experimental on RN 0.76)** — add to `android/app/build.gradle`:
  ```groovy
  android {
      defaultConfig {
          externalNativeBuild {
              cmake {
                  arguments "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON"
              }
          }
      }
  }
  ```
  This is unsupported on Expo SDK 52 and may not align all third-party `.so` files.
