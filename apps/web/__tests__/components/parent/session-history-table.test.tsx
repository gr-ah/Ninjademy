import { render, screen } from "@testing-library/react";
import { vi, describe, it, expect } from "vitest";
import React from "react";
import { SessionHistoryTable } from "@/components/parent/session-history-table";
import type { SessionSummary } from "@ninjademy/types";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

function makeSession(overrides: Partial<SessionSummary> = {}): SessionSummary {
  return {
    id: "s-1",
    subject: "math",
    startedAt: "2026-06-10T10:00:00Z",
    endedAt: "2026-06-10T10:10:00Z",
    durationSeconds: 90,
    questionCount: 10,
    correctCount: 8,
    accuracy: 0.8,
    ...overrides,
  };
}

describe("SessionHistoryTable", () => {
  it("shows empty state when there are no sessions", () => {
    render(<SessionHistoryTable sessions={[]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.getByText(/No completed sessions/)).toBeInTheDocument();
  });

  it("does not render a table in the empty state", () => {
    render(<SessionHistoryTable sessions={[]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders session subject, question count and accuracy", () => {
    render(<SessionHistoryTable sessions={[makeSession()]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.getByText("math")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
  });

  it("formats duration under 60s as seconds", () => {
    render(<SessionHistoryTable sessions={[makeSession({ durationSeconds: 45 })]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.getByText("45s")).toBeInTheDocument();
  });

  it("formats duration with a remainder as Xm Ys", () => {
    render(<SessionHistoryTable sessions={[makeSession({ durationSeconds: 90 })]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.getByText("1m 30s")).toBeInTheDocument();
  });

  it("omits seconds when duration is an exact number of minutes", () => {
    render(<SessionHistoryTable sessions={[makeSession({ durationSeconds: 120 })]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.getByText("2m")).toBeInTheDocument();
  });

  it("hides the prev link on page 1", () => {
    render(<SessionHistoryTable sessions={[makeSession()]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.queryByText(/← Prev/)).not.toBeInTheDocument();
  });

  it("shows the prev link when page > 1", () => {
    render(<SessionHistoryTable sessions={[makeSession()]} page={2} hasMore={false} childId="c-1" />);
    expect(screen.getByText(/← Prev/)).toBeInTheDocument();
  });

  it("shows the next link when hasMore is true", () => {
    render(<SessionHistoryTable sessions={[makeSession()]} page={1} hasMore={true} childId="c-1" />);
    expect(screen.getByText(/Next →/)).toBeInTheDocument();
  });

  it("hides the next link when hasMore is false", () => {
    render(<SessionHistoryTable sessions={[makeSession()]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.queryByText(/Next →/)).not.toBeInTheDocument();
  });

  it("pagination hrefs encode childId and correct page numbers", () => {
    render(<SessionHistoryTable sessions={[makeSession()]} page={2} hasMore={true} childId="c-42" />);
    expect(screen.getByText(/← Prev/).closest("a")).toHaveAttribute("href", "?childId=c-42&page=1");
    expect(screen.getByText(/Next →/).closest("a")).toHaveAttribute("href", "?childId=c-42&page=3");
  });

  it("colors accuracy ≥ 70% with brand-400", () => {
    render(<SessionHistoryTable sessions={[makeSession({ accuracy: 0.8 })]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.getByText("80%").className).toContain("brand-400");
  });

  it("colors accuracy 50–69% with accent", () => {
    render(<SessionHistoryTable sessions={[makeSession({ accuracy: 0.6 })]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.getByText("60%").className).toContain("accent");
  });

  it("colors accuracy < 50% with error", () => {
    render(<SessionHistoryTable sessions={[makeSession({ accuracy: 0.4 })]} page={1} hasMore={false} childId="c-1" />);
    expect(screen.getByText("40%").className).toContain("error");
  });
});
