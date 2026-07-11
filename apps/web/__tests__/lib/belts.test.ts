import { describe, it, expect } from "vitest";
import { getBeltDifficulty } from "@/lib/belts";

describe("getBeltDifficulty", () => {
  it("maps each of the first 9 belts to its own tier, unchanged", () => {
    expect(getBeltDifficulty(1)).toBe(1); // White Belt start
    expect(getBeltDifficulty(10)).toBe(1); // White Belt end
    expect(getBeltDifficulty(11)).toBe(2); // Yellow Belt start
    expect(getBeltDifficulty(90)).toBe(9); // Black Stripe Belt end
  });

  it("splits Black Belt across tiers 10 and 11", () => {
    expect(getBeltDifficulty(91)).toBe(10); // Black Belt, within-belt 1
    expect(getBeltDifficulty(95)).toBe(10); // Black Belt, within-belt 5
    expect(getBeltDifficulty(96)).toBe(11); // Black Belt, within-belt 6
    expect(getBeltDifficulty(100)).toBe(11); // Black Belt, within-belt 10
  });
});
