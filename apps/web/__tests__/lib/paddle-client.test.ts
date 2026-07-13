import { describe, it, expect } from "vitest";
import { annualSavingsPercent } from "@/lib/paddle-client";

describe("annualSavingsPercent", () => {
  it("computes the discount vs. 12x the monthly price", () => {
    expect(annualSavingsPercent(5.21, 50)).toBe(20);
  });

  it("returns null when the annual price isn't actually cheaper", () => {
    expect(annualSavingsPercent(5, 65)).toBeNull();
  });

  it("returns null for a $0 monthly price rather than dividing by zero", () => {
    expect(annualSavingsPercent(0, 50)).toBeNull();
  });
});
