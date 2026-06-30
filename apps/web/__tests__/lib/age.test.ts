import { describe, it, expect } from "vitest";
import { computeAge, isMinor, parseBirthInput, MINOR_AGE_THRESHOLD } from "@/lib/age";

// Fixed "now" so boundary cases are deterministic: 2025-06-15.
const NOW = new Date(2025, 5, 15); // month index 5 = June

describe("computeAge (conservative month-only turn rule)", () => {
  it("is still 12 during the birth month of the +13 year", () => {
    // Born June 2012 -> in June 2025 we cannot be sure 13 has been reached.
    expect(computeAge(6, 2012, NOW)).toBe(12);
  });

  it("turns 13 the month after the birth month", () => {
    expect(computeAge(5, 2012, NOW)).toBe(13); // born May 2012, now June 2025
  });

  it("counts a birth month later in the year as not yet reached", () => {
    expect(computeAge(12, 2012, NOW)).toBe(12); // born Dec 2012
  });

  it("handles a plain adult", () => {
    expect(computeAge(1, 1990, NOW)).toBe(35);
  });
});

describe("isMinor", () => {
  it("treats exactly-13 as not a minor", () => {
    expect(computeAge(5, 2012, NOW)).toBe(MINOR_AGE_THRESHOLD);
    expect(isMinor(5, 2012, NOW)).toBe(false);
  });

  it("treats borderline birth-month child as a minor", () => {
    expect(isMinor(6, 2012, NOW)).toBe(true);
  });

  it("treats a young child as a minor", () => {
    expect(isMinor(1, 2018, NOW)).toBe(true);
  });
});

describe("parseBirthInput", () => {
  it("accepts valid month/year (incl. string inputs)", () => {
    expect(parseBirthInput("6", "2012", NOW)).toEqual({ birthMonth: 6, birthYear: 2012 });
  });

  it("rejects out-of-range month", () => {
    expect(parseBirthInput(0, 2012, NOW)).toBeNull();
    expect(parseBirthInput(13, 2012, NOW)).toBeNull();
  });

  it("rejects a future year and absurd past year", () => {
    expect(parseBirthInput(6, 2026, NOW)).toBeNull();
    expect(parseBirthInput(6, 1800, NOW)).toBeNull();
  });

  it("rejects non-numeric / empty input", () => {
    expect(parseBirthInput("", "", NOW)).toBeNull();
    expect(parseBirthInput("abc", "2012", NOW)).toBeNull();
  });
});
