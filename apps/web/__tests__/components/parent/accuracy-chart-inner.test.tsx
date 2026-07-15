import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import React from "react";
import { AccuracyChartInner } from "@/components/parent/accuracy-chart-inner";
import type { DailyAccuracyPoint, WeeklyAccuracyPoint } from "@ninjademy/types";

const data: DailyAccuracyPoint[] = [
  { dayStart: "2026-07-07", subject: "math", accuracy: 0.7 },
  { dayStart: "2026-07-07", subject: "reading", accuracy: 0.5 },
  { dayStart: "2026-07-08", subject: "math", accuracy: 0.9 },
  { dayStart: "2026-07-08", subject: "reading", accuracy: 0.6 },
];

const weeklyData: WeeklyAccuracyPoint[] = [
  { weekStart: "2026-06-29", subject: "math", accuracy: 0.6 },
  { weekStart: "2026-07-06", subject: "math", accuracy: 0.75 },
];

describe("AccuracyChartInner", () => {
  it("shows the empty state when there's no session data", () => {
    render(<AccuracyChartInner data={[]} weeklyData={[]} sessionCount={0} />);
    expect(screen.getByText("No session data yet.")).toBeInTheDocument();
  });

  it("renders a toggle chip only for subjects that have data, all on by default", () => {
    render(<AccuracyChartInner data={data} weeklyData={weeklyData} sessionCount={4} />);
    const math = screen.getByRole("button", { name: "Math" });
    const reading = screen.getByRole("button", { name: "Reading" });
    expect(math).toHaveAttribute("aria-pressed", "true");
    expect(reading).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "Science" })).not.toBeInTheDocument();
  });

  it("toggles a subject off on click", () => {
    render(<AccuracyChartInner data={data} weeklyData={weeklyData} sessionCount={4} />);
    const math = screen.getByRole("button", { name: "Math" });
    fireEvent.click(math);
    expect(math).toHaveAttribute("aria-pressed", "false");
  });

  it("shows a 'no subjects selected' message once every subject is toggled off", () => {
    render(<AccuracyChartInner data={data} weeklyData={weeklyData} sessionCount={4} />);
    fireEvent.click(screen.getByRole("button", { name: "Math" }));
    fireEvent.click(screen.getByRole("button", { name: "Reading" }));
    expect(screen.getByText("No subjects selected.")).toBeInTheDocument();
  });

  it("shows a delta pill comparing this week's average to last week's, for active subjects only", () => {
    render(<AccuracyChartInner data={data} weeklyData={weeklyData} sessionCount={4} />);
    // 75% - 60% = +15%, from the math weeklyData points (reading has no weekly data)
    fireEvent.click(screen.getByRole("button", { name: "Reading" }));
    expect(screen.getByText("+15% vs last week")).toBeInTheDocument();
  });

  it("omits the delta pill when there's less than two weeks of data", () => {
    render(<AccuracyChartInner data={data} weeklyData={[weeklyData[1]!]} sessionCount={4} />);
    expect(screen.queryByText(/vs last week/)).not.toBeInTheDocument();
  });

  it("shows a low-session note under 3 sessions", () => {
    render(<AccuracyChartInner data={data} weeklyData={weeklyData} sessionCount={2} />);
    expect(screen.getByText(/Trends appear after 3\+ sessions/)).toBeInTheDocument();
  });

  it("hides the low-session note at 3+ sessions", () => {
    render(<AccuracyChartInner data={data} weeklyData={weeklyData} sessionCount={3} />);
    expect(screen.queryByText(/Trends appear after 3\+ sessions/)).not.toBeInTheDocument();
  });
});
