import * as Sentry from "@sentry/nextjs";

// No-ops when NEXT_PUBLIC_SENTRY_DSN is unset (dev, and prod until wired up in
// Vercel), matching the fail-open pattern used by rate-limit.ts/entitlements.ts.
Sentry.init({
  dsn: process.env["NEXT_PUBLIC_SENTRY_DSN"],
  environment: process.env["VERCEL_ENV"] ?? "development",
  tracesSampleRate: 0,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
