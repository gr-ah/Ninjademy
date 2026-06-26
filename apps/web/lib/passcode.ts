import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

const ITERATIONS = 100_000;
const KEY_LEN = 32;
const DIGEST = "sha256";

export function hashPasscode(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = pbkdf2Sync(pin, salt, ITERATIONS, KEY_LEN, DIGEST).toString("hex");
  return `${salt}:${key}`;
}

export function verifyPasscode(pin: string, stored: string): boolean {
  const [salt, expectedKey] = stored.split(":");
  if (!salt || !expectedKey) return false;
  const actualKey = pbkdf2Sync(pin, salt, ITERATIONS, KEY_LEN, DIGEST).toString("hex");
  return timingSafeEqual(Buffer.from(actualKey), Buffer.from(expectedKey));
}
