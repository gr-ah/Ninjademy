import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import React from "react";
import { AccuracyChartInner } from "@/components/parent/accuracy-chart-inner";
import type { DailyAccuracyPoint } from "@ninjademy/types";

const data: DailyAccuracyPoint[] = [
  { dayStart: "2026-07-07", subject: "math", accuracy: 0.7 },
  { dayStart: "2026-07-07", subject: "reading", accuracy: 0.5 },
  { dayStart: "2026-07-08", subject: "math", accuracy: 0.9 },
  { dayStart: "2026-07-08", subject: "reading", accuracy: 0.6 },
];

describe("AccuracyChartInner", () => {
  it("shows the empty state when there's no session data", () => {
    render(<AccuracyChartInner data={[]} />);
    expect(screen.getByText("No session data yet.")).toBeInTheDocument();
  });

  it("renders a toggle chip only for subjects that have data, all on by default", () => {
    render(<AccuracyChartInner data={data} />);
    const math = screen.getByRole("button", { name: "Math" });
    const reading = screen.getByRole("button", { name: "Reading" });
    expect(math).toHaveAttribute("aria-pressed", "true");
    expect(reading).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "Science" })).not.toBeInTheDocument();
  });

  it("toggles a subject off on click", () => {
    render(<AccuracyChartInner data={data} />);
    const math = screen.getByRole("button", { name: "Math" });
    fireEvent.click(math);
    expect(math).toHaveAttribute("aria-pressed", "false");
  });

  it("shows a 'no subjects selected' message once every subject is toggled off", () => {
    render(<AccuracyChartInner data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Math" }));
    fireEvent.click(screen.getByRole("button", { name: "Reading" }));
    expect(screen.getByText("No subjects selected.")).toBeInTheDocument();
  });
});
