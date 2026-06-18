import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import React from "react";
import { SubjectLevelGrid } from "@/components/parent/subject-level-grid";

describe("SubjectLevelGrid", () => {
  it("renders all five subjects", () => {
    render(<SubjectLevelGrid levels={[]} />);
    for (const label of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("defaults to White Belt Lv 1/10 and 0 XP for subjects not in the levels array", () => {
    render(<SubjectLevelGrid levels={[]} />);
    // Level 1 = White Belt, Lv 1/10 — 5 subjects all at default
    expect(screen.getAllByText("White Belt")).toHaveLength(5);
    expect(screen.getAllByText("Lv 1/10")).toHaveLength(5);
    expect(screen.getAllByText("0 XP")).toHaveLength(5);
  });

  it("shows the correct belt name and XP for supplied subjects", () => {
    render(<SubjectLevelGrid levels={[
      { subject: "math", level: 3, xp: 250 },   // White Belt, Lv 3/10
      { subject: "reading", level: 2, xp: 45 }, // White Belt, Lv 2/10
    ]} />);
    // Both are still White Belt (levels 1-10)
    expect(screen.getAllByText("White Belt").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("250 XP")).toBeInTheDocument();
    expect(screen.getByText("45 XP")).toBeInTheDocument();
    // Level 3 in belt = "Lv 3/10"
    expect(screen.getByText("Lv 3/10")).toBeInTheDocument();
    expect(screen.getByText("Lv 2/10")).toBeInTheDocument();
  });

  it("shows correct belt when level is in Yellow Belt range (11-20)", () => {
    render(<SubjectLevelGrid levels={[{ subject: "math", level: 11, xp: 0 }]} />);
    // Math is now Yellow Belt; the other 4 subjects default to White Belt
    expect(screen.getByText("Yellow Belt")).toBeInTheDocument();
    // Lv 1/10 appears for math (Yellow Belt level 1) and the 4 default White Belt subjects
    expect(screen.getAllByText("Lv 1/10").length).toBeGreaterThanOrEqual(1);
  });

  it("XP bar width reflects progress within the current level", () => {
    // xp=250, XP_PER_LEVEL=100 → xpProgress = 250 % 100 = 50
    const { container } = render(
      <SubjectLevelGrid levels={[{ subject: "math", level: 3, xp: 250 }]} />
    );
    const bar = Array.from(container.querySelectorAll<HTMLElement>("[style]"))
      .find((el) => el.style.width === "50%");
    expect(bar).toBeTruthy();
  });

  it("XP bar is 0% wide when XP is an exact multiple of XP_PER_LEVEL", () => {
    const { container } = render(
      <SubjectLevelGrid levels={[{ subject: "science", level: 2, xp: 200 }]} />
    );
    const bar = Array.from(container.querySelectorAll<HTMLElement>("[style]"))
      .find((el) => el.style.width === "0%");
    expect(bar).toBeTruthy();
  });
});
