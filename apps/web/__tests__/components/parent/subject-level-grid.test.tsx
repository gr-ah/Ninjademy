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

  it("defaults to level 1 and 0 XP for subjects not in the levels array", () => {
    render(<SubjectLevelGrid levels={[]} />);
    expect(screen.getAllByText("Lv 1")).toHaveLength(5);
    expect(screen.getAllByText("0 XP")).toHaveLength(5);
  });

  it("shows the correct level and XP for supplied subjects", () => {
    render(<SubjectLevelGrid levels={[
      { subject: "math", level: 3, xp: 250 },
      { subject: "reading", level: 2, xp: 45 },
    ]} />);
    expect(screen.getByText("Lv 3")).toBeInTheDocument();
    expect(screen.getByText("250 XP")).toBeInTheDocument();
    expect(screen.getByText("Lv 2")).toBeInTheDocument();
    expect(screen.getByText("45 XP")).toBeInTheDocument();
  });

  it("other subjects still default to level 1 when only some are supplied", () => {
    render(<SubjectLevelGrid levels={[{ subject: "math", level: 5, xp: 500 }]} />);
    // Four subjects not supplied should show Lv 1
    expect(screen.getAllByText("Lv 1")).toHaveLength(4);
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
