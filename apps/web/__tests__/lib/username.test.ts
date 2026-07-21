import { describe, it, expect } from "vitest";
import {
  normalizeUsername,
  isValidUsername,
  usernameToEmail,
  isSyntheticEmail,
  parseLoginIdentifier,
  generateUsernameCandidate,
  SYNTHETIC_EMAIL_DOMAIN,
} from "@/lib/username";

describe("normalizeUsername", () => {
  it("trims and lowercases", () => {
    expect(normalizeUsername("  Alex_01 ")).toBe("alex_01");
  });
});

describe("isValidUsername", () => {
  it("accepts 3-20 char lowercase alphanumeric + underscore", () => {
    expect(isValidUsername("alex")).toBe(true);
    expect(isValidUsername("Alex_01")).toBe(true); // normalized first
    expect(isValidUsername("a_b_c")).toBe(true);
  });

  it("rejects too short / too long", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("a".repeat(21))).toBe(false);
  });

  it("rejects disallowed characters", () => {
    expect(isValidUsername("alex.01")).toBe(false);
    expect(isValidUsername("alex-01")).toBe(false);
    expect(isValidUsername("alex 01")).toBe(false);
    expect(isValidUsername("alex@x")).toBe(false);
  });

  it("rejects reserved names (case-insensitive)", () => {
    expect(isValidUsername("admin")).toBe(false);
    expect(isValidUsername("Support")).toBe(false);
    expect(isValidUsername("ninjademy")).toBe(false);
  });
});

describe("usernameToEmail / isSyntheticEmail", () => {
  it("maps username to the synthetic domain", () => {
    expect(usernameToEmail(" Alex_01 ")).toBe(`alex_01@${SYNTHETIC_EMAIL_DOMAIN}`);
  });

  it("round-trips synthetic detection", () => {
    expect(isSyntheticEmail(usernameToEmail("alex"))).toBe(true);
    expect(isSyntheticEmail("ALEX@" + SYNTHETIC_EMAIL_DOMAIN.toUpperCase())).toBe(true);
    expect(isSyntheticEmail("parent@example.com")).toBe(false);
  });
});

describe("generateUsernameCandidate", () => {
  it("slugifies a name into a valid username", () => {
    const candidate = generateUsernameCandidate("Ava Chen");
    expect(candidate).toBe("ava_chen");
    expect(isValidUsername(candidate)).toBe(true);
  });

  it("appends a numeric suffix on non-zero attempts", () => {
    expect(generateUsernameCandidate("Ava Chen", 1)).toBe("ava_chen2");
    expect(generateUsernameCandidate("Ava Chen", 2)).toBe("ava_chen3");
  });

  it("falls back to a student_ prefix when the slug is too short", () => {
    const candidate = generateUsernameCandidate("A");
    expect(candidate.length).toBeGreaterThanOrEqual(3);
    expect(isValidUsername(candidate)).toBe(true);
  });

  it("never exceeds the 20-char username cap", () => {
    const candidate = generateUsernameCandidate("A Very Long Student Full Name Indeed", 5);
    expect(candidate.length).toBeLessThanOrEqual(20);
  });

  it("reserves room for the suffix instead of truncating the base first", () => {
    // Regression: previously the base was hard-cut to 16 chars before the
    // suffix was appended, so two names differing only after char 16 (e.g. a
    // disambiguating timestamp) produced the identical base — exactly what
    // happened with "E2E Student <epoch-ms>" test names, which all truncated
    // to the same "e2e_student_1784" prefix on any given day and exhausted
    // the 20-attempt retry space.
    const nameA = "E2E Student 1784571733676";
    const nameB = "E2E Student 1784999999999";
    expect(generateUsernameCandidate(nameA)).not.toBe(generateUsernameCandidate(nameB));
  });

  it("preserves more of a long name's distinguishing tail than the old fixed 16-char cut", () => {
    const candidate = generateUsernameCandidate("E2E Student 1784571733676");
    expect(candidate.length).toBeGreaterThan(16);
    expect(candidate).toBe("e2e_student_17845717");
  });
});

describe("parseLoginIdentifier", () => {
  it("treats an input with @ as a real email (lowercased)", () => {
    expect(parseLoginIdentifier("  Parent@Example.com ")).toEqual({
      kind: "email",
      email: "parent@example.com",
    });
  });

  it("treats a bare token as a username → synthetic email", () => {
    expect(parseLoginIdentifier(" Alex_01 ")).toEqual({
      kind: "username",
      username: "alex_01",
      email: `alex_01@${SYNTHETIC_EMAIL_DOMAIN}`,
    });
  });
});
