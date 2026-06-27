import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type RateLimiter = { limit: (key: string) => Promise<{ success: boolean }> };

// When Upstash env vars are absent (local dev, CI tests) every request passes through.
function makeRatelimit(prefix: string, max: number): RateLimiter {
  if (!process.env["UPSTASH_REDIS_REST_URL"] || !process.env["UPSTASH_REDIS_REST_TOKEN"]) {
    return { limit: () => Promise.resolve({ success: true }) };
  }
  return new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(max, "1 m"),
    prefix,
  });
}

export const questionsRateLimit = makeRatelimit("rl:questions", 60);
export const answerRateLimit = makeRatelimit("rl:answer", 30);
