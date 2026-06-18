"use client";

import dynamic from "next/dynamic";
import type { WeeklyAccuracyPoint } from "@ninjademy/types";

// Recharts uses useLayoutEffect internally — must be client-only
const Chart = dynamic(() => import("./accuracy-chart-inner").then((m) => m.AccuracyChartInner), {
  ssr: false,
  loading: () => <div className="h-48 bg-neutral-900 rounded-md animate-pulse" />,
});

export function AccuracyChart({ data }: { data: WeeklyAccuracyPoint[] }) {
  return <Chart data={data} />;
}
