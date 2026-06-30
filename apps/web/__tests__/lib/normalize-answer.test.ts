import { describe, it, expect } from "vitest";
import { normalizeAnswer } from "@/lib/normalize-answer";

describe("normalizeAnswer", () => {
  it("treats digit, digit-ordinal and word forms of an ordinal as equal", () => {
    const forms = ["3", "3rd", "third", "Third", "3rd.", " 3 "];
    const normalized = forms.map(normalizeAnswer);
    expect(new Set(normalized)).toEqual(new Set(["3"]));
  });

  it("collapses multi-digit ordinal suffixes", () => {
    expect(normalizeAnswer("21st")).toBe("21");
    expect(normalizeAnswer("twentieth")).toBe("20");
  });

  it("normalizes word cardinals to digits", () => {
    expect(normalizeAnswer("four")).toBe("4");
    expect(normalizeAnswer("Seven")).toBe("7");
  });

  it("leaves non-numeric answers intact aside from casing and punctuation", () => {
    expect(normalizeAnswer("  Photosynthesis! ")).toBe("photosynthesis");
  });
});
