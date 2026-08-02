import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { StudentSubjectGrid } from "@/components/educator/student-subject-grid";

describe("StudentSubjectGrid", () => {
  it("renders all five subjects", () => {
    render(<StudentSubjectGrid levels={[]} />);
    for (const label of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("defaults to White Belt Lv 1/10 and 0 XP for subjects not in the levels array", () => {
    render(<StudentSubjectGrid levels={[]} />);
    // Coding's pill has no grade suffix, the other 4 append "· Kindergarten".
    expect(screen.getAllByText(/White Belt/)).toHaveLength(5);
    expect(screen.getAllByText("Lv 1/10")).toHaveLength(5);
    expect(screen.getAllByText("0 XP")).toHaveLength(5);
  });

  it("appends the curriculum grade to the belt pill, suppressed for Coding", () => {
    render(<StudentSubjectGrid levels={[{ subject: "math", level: 21, xp: 50 }]} />); // Orange Belt, tier 3 -> Grade 2
    expect(screen.getByText("Orange Belt · Grade 2")).toBeInTheDocument();
    expect(screen.getAllByText("White Belt · Kindergarten")).toHaveLength(3); // reading, science, writing
    expect(screen.getByText("White Belt")).toBeInTheDocument(); // coding, no grade suffix
  });

  it("shows a single Kindergarten-standards note when no subjects have progressed", () => {
    render(<StudentSubjectGrid levels={[]} />);
    expect(screen.getByText("Math, Reading, Science, Writing & Coding — Kindergarten standards")).toBeInTheDocument();
  });

  it("splits subjects into separate grade notes once they diverge", () => {
    render(<StudentSubjectGrid levels={[{ subject: "math", level: 21, xp: 50 }]} />);
    expect(screen.getByText("Math — Grade 2 standards")).toBeInTheDocument();
    expect(screen.getByText("Reading, Science, Writing & Coding — Kindergarten standards")).toBeInTheDocument();
  });

  it("shows a not-started nudge for subjects with 0 XP", () => {
    render(<StudentSubjectGrid levels={[]} />);
    expect(screen.getAllByText("Not started")).toHaveLength(5);
  });
});
