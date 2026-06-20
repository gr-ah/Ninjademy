import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ninjademy/types"],
  webpack(config) {
    // Tailwind v4 generates a large processed CSS string that exceeds webpack's
    // 100KB big-string threshold, producing a serialization warning in the cache.
    // Enabling gzip compression converts serialized strings to Buffers, silencing it.
    const cache = config.cache as Record<string, unknown> | undefined | false;
    if (cache && typeof cache === "object" && cache["type"] === "filesystem") {
      cache["compression"] = "gzip";
    }
    return config;
  },
};

export default nextConfig;
