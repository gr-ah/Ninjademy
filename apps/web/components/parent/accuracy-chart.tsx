"use client";

import dynamic from "next/dynamic";
import type { DailyAccuracyPoint, WeeklyAccuracyPoint } from "@ninjademy/types";

// Recharts uses useLayoutEffect internally — must be client-only
const Chart = dynamic(() => import("./accuracy-chart-inner").then((m) => m.AccuracyChartInner), {
  ssr: false,
  loading: () => <div className="h-48 bg-surface rounded-md animate-pulse" />,
});

interface Props {
  data: DailyAccuracyPoint[];
  weeklyData: WeeklyAccuracyPoint[];
  sessionCount: number;
}

export function AccuracyChart({ data, weeklyData, sessionCount }: Props) {
  return <Chart data={data} weeklyData={weeklyData} sessionCount={sessionCount} />;
}
