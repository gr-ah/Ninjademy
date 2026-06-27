import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type RateLimiter = { limit: (key: string) => Promise<{ success: boolean }> };

// Lazy singleton — Redis.fromEnv() is deferred to first request so a missing
// or malformed env var doesn't crash the Next.js build.
function makeRatelimit(prefix: string, max: number): RateLimiter {
  let limiter: Ratelimit | null = null;
  return {
    limit: (key: string) => {
      const url = process.env["UPSTASH_REDIS_REST_URL"];
      const token = process.env["UPSTASH_REDIS_REST_TOKEN"];
      if (!url || !token || !url.startsWith("https://")) {
        return Promise.resolve({ success: true });
      }
      limiter ??= new Ratelimit({
        redis: Redis.fromEnv(),
        limiter: Ratelimit.slidingWindow(max, "1 m"),
        prefix,
      });
      return limiter.limit(key);
    },
  };
}

export const questionsRateLimit = makeRatelimit("rl:questions", 60);
export const answerRateLimit = makeRatelimit("rl:answer", 30);
