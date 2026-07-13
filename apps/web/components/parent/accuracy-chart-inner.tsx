"use client";

import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { DailyAccuracyPoint, Subject } from "@ninjademy/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function AccuracyChartInner({ data }: { data: DailyAccuracyPoint[] }) {
  const subjectsWithData = SUBJECTS.filter((s) => data.some((d) => d.subject === s));
  const [active, setActive] = useState<Set<Subject>>(() => new Set(subjectsWithData));

  function toggle(subject: Subject) {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(subject)) next.delete(subject);
      else next.add(subject);
      return next;
    });
  }

  if (!data.length) {
    return (
      <div className="h-48 flex items-center justify-center text-sm text-kid-text-tertiary">
        No session data yet.
      </div>
    );
  }

  // Blend whichever subjects are toggled on into one line per day — only
  // subjects with an actual value that day count toward it, so a subject
  // with a gap doesn't silently drag the average down. With exactly one
  // subject active this is just that subject's own numbers; no separate
  // code path needed.
  const days = [...new Set(data.map((d) => d.dayStart))].sort();
  const chartData = days.map((day) => {
    const values = data
      .filter((d) => d.dayStart === day && active.has(d.subject))
      .map((d) => Math.round(d.accuracy * 100));
    return {
      day: formatDay(day),
      average: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null,
    };
  });

  const showDots = days.length === 1;
  const onlyActive = active.size === 1 ? active.values().next().value ?? null : null;
  const lineColor = onlyActive ? SUBJECT_CONFIG[onlyActive].chartColor : "var(--kid-text-tertiary)";

  return (
    <div>
      {active.size === 0 ? (
        <div className="h-48 flex items-center justify-center text-sm text-kid-text-tertiary">
          No subjects selected.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={192}>
          <LineChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="day"
              tick={{ fontSize: 11, fill: "var(--kid-text-tertiary)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 11, fill: "var(--kid-text-tertiary)" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={{ backgroundColor: "var(--kid-surface-raised)", border: "1px solid var(--kid-border-strong)", borderRadius: 12, fontSize: 12 }}
              formatter={(value) => [`${value}%`, onlyActive ? SUBJECT_CONFIG[onlyActive].label : "Average"]}
              labelStyle={{ color: "var(--kid-text-secondary)" }}
            />
            <Line
              type="monotone"
              dataKey="average"
              stroke={lineColor}
              strokeWidth={2}
              dot={showDots ? { r: 4, fill: lineColor } : false}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
      <div className="flex gap-1.5 flex-wrap justify-center mt-2">
        {subjectsWithData.map((subject) => {
          const isOn = active.has(subject);
          return (
            <button
              key={subject}
              type="button"
              onClick={() => toggle(subject)}
              aria-pressed={isOn}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              style={{
                borderColor: "var(--kid-border-strong)",
                color: "var(--kid-text-secondary)",
                opacity: isOn ? 1 : 0.4,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: isOn ? SUBJECT_CONFIG[subject].chartColor : "var(--kid-text-tertiary)" }}
              />
              {SUBJECT_CONFIG[subject].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
