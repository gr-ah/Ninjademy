import { describe, it, expect } from "vitest";
import { CURRICULUM, getCurriculumTier } from "@/lib/curriculum";
import type { Subject } from "@ninjademy/types";

const SUBJECTS: Subject[] = ["math", "reading", "science", "writing", "coding"];

describe("curriculum", () => {
  it("has exactly 11 tiers for every subject", () => {
    for (const subject of SUBJECTS) {
      expect(CURRICULUM[subject]).toHaveLength(11);
    }
  });

  it("getCurriculumTier resolves the matching tier row", () => {
    expect(getCurriculumTier("math", 1)).toEqual({ tier: 1, grade: "K", topics: expect.any(String) });
    expect(getCurriculumTier("coding", 11).grade).toBe("G7");
  });
});
