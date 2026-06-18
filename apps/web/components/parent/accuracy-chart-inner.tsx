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
import type { WeeklyAccuracyPoint } from "@ninjademy/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";

function formatWeek(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function AccuracyChartInner({ data }: { data: WeeklyAccuracyPoint[] }) {
  if (!data.length) {
    return (
      <div className="h-48 flex items-center justify-center text-sm text-neutral-500">
        No session data yet.
      </div>
    );
  }

  // Pivot: [{ weekStart, math, reading, ... }]
  const weeks = [...new Set(data.map((d) => d.weekStart))].sort();
  const pivoted = weeks.map((week) => {
    const row: Record<string, string | number> = { week: formatWeek(week) };
    for (const point of data) {
      if (point.weekStart === week) {
        row[point.subject] = Math.round(point.accuracy * 100);
      }
    }
    return row;
  });

  // Only render lines for subjects that have data
  const activeSubjects = SUBJECTS.filter((s) => data.some((d) => d.subject === s));

  return (
    <ResponsiveContainer width="100%" height={192}>
      <LineChart data={pivoted} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <XAxis
          dataKey="week"
          tick={{ fontSize: 11, fill: "#737373" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 11, fill: "#737373" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          contentStyle={{ backgroundColor: "#171717", border: "1px solid #404040", borderRadius: 6, fontSize: 12 }}
          formatter={(value) => [`${value}%`]}
          labelStyle={{ color: "#a3a3a3" }}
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
            dot={false}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
