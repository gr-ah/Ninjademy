import { describe, it, expect } from "vitest";
import {
  normalizeUsername,
  isValidUsername,
  usernameToEmail,
  isSyntheticEmail,
  parseLoginIdentifier,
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
