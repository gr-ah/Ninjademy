import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ninjademy/types"],
  webpack(config) {
    // Tailwind v4 generates a large processed CSS string (~243KiB) that exceeds
    // webpack's 100KB big-string threshold, producing a serialization warning in
    // the filesystem cache. Enabling gzip compression converts large serialized
    // strings to Buffers, silencing it and reducing .next/cache disk usage.
    const cache = config.cache as { type?: string; compression?: string } | false | undefined;
    if (cache && cache.type === "filesystem") {
      cache.compression = "gzip";
    }
    return config;
  },
};

export default nextConfig;
