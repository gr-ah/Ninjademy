import type { WeekSummary } from "@/lib/week-summary";

interface Props {
  summary: WeekSummary;
  subjectsStarted: number;
  totalSubjects: number;
}

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div>
      <p className="text-2xl font-bold text-kid-text leading-tight">{value}</p>
      <p className="text-xs text-kid-text-tertiary mt-0.5">{label}</p>
    </div>
  );
}

export function WeekSummaryStrip({ summary, subjectsStarted, totalSubjects }: Props) {
  return (
    <section
      className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-5 py-4"
      style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20 }}
    >
      <Stat
        value={<>{summary.minutes} <span className="text-sm font-normal text-kid-text-tertiary">min</span></>}
        label="Focused practice (7 days)"
      />
      <Stat value={summary.sessionCount} label="Sessions completed" />
      <Stat value={<>🔥 {summary.dayStreak}</>} label="Day streak" />
      <Stat
        value={<>{subjectsStarted} <span className="text-sm font-normal text-kid-text-tertiary">of {totalSubjects}</span></>}
        label="Subjects started"
      />
    </section>
  );
}
