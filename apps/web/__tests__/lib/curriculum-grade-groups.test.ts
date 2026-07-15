import { describe, it, expect } from "vitest";
import { groupSubjectsByGrade, gradeLabel } from "@/lib/curriculum-grade-groups";

describe("groupSubjectsByGrade", () => {
  it("defaults every subject to Kindergarten (tier 1) when no levels are given", () => {
    const groups = groupSubjectsByGrade({});
    expect(groups).toHaveLength(1);
    expect(groups[0]).toEqual({
      grade: "K",
      subjects: ["math", "reading", "science", "writing", "coding"],
    });
  });

  it("groups subjects that land on the same grade band together", () => {
    // level 21 -> getBeltDifficulty -> tier 3 -> "G2" for both math and reading
    const groups = groupSubjectsByGrade({ math: 21, reading: 21 });
    const g2 = groups.find((g) => g.grade === "G2");
    expect(g2?.subjects).toEqual(["math", "reading"]);
  });

  it("separates subjects at different tiers into different groups", () => {
    const groups = groupSubjectsByGrade({ math: 21, reading: 1 });
    expect(groups.find((g) => g.subjects.includes("math"))?.grade).toBe("G2");
    expect(groups.find((g) => g.subjects.includes("reading"))?.grade).toBe("K");
  });
});

describe("gradeLabel", () => {
  it("spells out Kindergarten for tier 1", () => {
    expect(gradeLabel("K")).toBe("Kindergarten");
  });

  it("strips the G prefix for numbered grades, including ranges", () => {
    expect(gradeLabel("G2")).toBe("Grade 2");
    expect(gradeLabel("G6–7")).toBe("Grade 6–7");
  });
});
