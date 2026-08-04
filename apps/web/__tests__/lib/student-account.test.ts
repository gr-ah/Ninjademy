import { describe, it, expect } from "vitest";
import { generateTemporaryPassword } from "@/lib/student-account";

// Mirrors Supabase Auth's password_requirements = "lower_upper_letters_digits_symbols"
// (supabase/config.toml) — a password missing any of these four classes is
// rejected at account-creation/password-reset time.
const LOWER = /[a-z]/;
const UPPER = /[A-Z]/;
const DIGIT = /[0-9]/;
const SYMBOL = /[!@#$%^&*()\-_=+]/;

describe("generateTemporaryPassword", () => {
  it("is 16 characters long", () => {
    expect(generateTemporaryPassword()).toHaveLength(16);
  });

  it("always contains at least one character of each required class", () => {
    // Random generation — run enough iterations that a regression (e.g.
    // reverting to plain alphanumeric output) would reliably fail.
    for (let i = 0; i < 200; i++) {
      const password = generateTemporaryPassword();
      expect(password).toMatch(LOWER);
      expect(password).toMatch(UPPER);
      expect(password).toMatch(DIGIT);
      expect(password).toMatch(SYMBOL);
    }
  });

  it("generates different passwords on each call", () => {
    const passwords = new Set(Array.from({ length: 20 }, () => generateTemporaryPassword()));
    expect(passwords.size).toBe(20);
  });
});
