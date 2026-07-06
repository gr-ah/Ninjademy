"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import type { DailyAccuracyPoint } from "@ninjademy/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function AccuracyChartInner({ data }: { data: DailyAccuracyPoint[] }) {
  if (!data.length) {
    return (
      <div className="h-48 flex items-center justify-center text-sm text-fg-faint">
        No session data yet.
      </div>
    );
  }

  // Pivot: [{ dayStart, math, reading, ... }]
  const days = [...new Set(data.map((d) => d.dayStart))].sort();
  const pivoted = days.map((day) => {
    const row: Record<string, string | number> = { day: formatDay(day) };
    for (const point of data) {
      if (point.dayStart === day) {
        row[point.subject] = Math.round(point.accuracy * 100);
      }
    }
    return row;
  });

  // Only render lines for subjects that have data
  const activeSubjects = SUBJECTS.filter((s) => data.some((d) => d.subject === s));

  // A single day has no segment to draw — show dots so the point is visible
  const showDots = days.length === 1;

  return (
    <ResponsiveContainer width="100%" height={192}>
      <LineChart data={pivoted} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <XAxis
          dataKey="day"
          tick={{ fontSize: 11, fill: "var(--fg-faint)" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 11, fill: "var(--fg-faint)" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          contentStyle={{ backgroundColor: "var(--surface-raised)", border: "1px solid var(--border-strong)", borderRadius: 6, fontSize: 12 }}
          formatter={(value) => [`${value}%`]}
          labelStyle={{ color: "var(--fg-muted)" }}
        />
        <Legend
          wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
          formatter={(value) => SUBJECT_CONFIG[value as keyof typeof SUBJECT_CONFIG]?.label ?? value}
        />
        {activeSubjects.map((subject) => (
          <Line
            key={subject}
            type="monotone"
            dataKey={subject}
            stroke={SUBJECT_CONFIG[subject].chartColor}
            strokeWidth={2}
            dot={showDots ? { r: 4, fill: SUBJECT_CONFIG[subject].chartColor } : false}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
