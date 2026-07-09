import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  transpilePackages: ["@ninjademy/types"],
  headers() {
    return Promise.resolve([
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ]);
  },
  webpack(config, { nextRuntime }) {
    // Tailwind v4 generates a large CSS string (>100KB) that triggers a webpack
    // serialization warning in the filesystem cache. Gzip converts large strings
    // to Buffers, silencing it and reducing .next/cache disk usage.
    const cache = config.cache as { type?: string; compression?: string } | false | undefined;
    if (cache && cache.type === "filesystem") {
      cache.compression = "gzip";
    }

    // @supabase/supabase-js v2 bundles @supabase/realtime-js, which pulls in
    // WebSocket + Node.js APIs incompatible with the Edge Runtime, causing
    // MIDDLEWARE_INVOCATION_FAILED. The middleware only needs Supabase Auth,
    // never Realtime. Replace the whole package with a no-op stub so the
    // middleware bundle stays small and Edge-compatible.
    if (nextRuntime === "edge") {
      config.resolve.alias = {
        ...config.resolve.alias,
        "@supabase/realtime-js": require.resolve("./lib/realtime-noop.ts"),
      };
    }

    return config;
  },
};

// authToken/org/project are unset until Sentry is provisioned — the plugin
// just skips source-map upload with a console notice rather than failing
// the build, same fail-open pattern as the rest of this config.
export default withSentryConfig(nextConfig, {
  ...(process.env["SENTRY_ORG"] ? { org: process.env["SENTRY_ORG"] } : {}),
  ...(process.env["SENTRY_PROJECT"] ? { project: process.env["SENTRY_PROJECT"] } : {}),
  ...(process.env["SENTRY_AUTH_TOKEN"] ? { authToken: process.env["SENTRY_AUTH_TOKEN"] } : {}),
  silent: true,
  webpack: {
    treeshake: { removeDebugLogging: true },
    automaticVercelMonitors: false,
  },
});
