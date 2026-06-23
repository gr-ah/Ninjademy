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
- **Android**: running emulator + app installed (`JAVA_HOME=$(/usr/libexec/java_home -v 21) npx expo run:android --no-bundler` from `apps/mobile`)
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
