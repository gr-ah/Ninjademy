import Link from "next/link";
import type { Subject } from "@ninjademy/types";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

interface Props {
  childId: string;
  subject: Subject;
  beltName: string;
  achievedAt: string;
}

export function AchievementBanner({ childId, subject, beltName, achievedAt }: Props) {
  const date = new Date(achievedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <section
      className="flex items-center gap-4 px-5 py-4"
      style={{
        background:
          "linear-gradient(90deg, color-mix(in srgb, var(--color-brand-400) 10%, transparent), color-mix(in srgb, var(--color-brand-400) 2%, transparent))",
        border: "1px solid color-mix(in srgb, var(--color-brand-400) 35%, transparent)",
        borderRadius: 20,
      }}
    >
      <div
        className="flex items-center justify-center rounded-2xl text-2xl flex-shrink-0"
        style={{ width: 46, height: 46, background: "color-mix(in srgb, var(--color-brand-400) 14%, transparent)" }}
      >
        🥋
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-kid-text">
          Reached {beltName} in {SUBJECT_CONFIG[subject].label}
        </p>
        <p className="text-xs text-kid-text-tertiary mt-0.5">{date}</p>
      </div>
      <Link
        href={`/parent/children/${childId}/certificates`}
        className="text-xs font-semibold text-brand-400 hover:text-brand-300 transition-colors whitespace-nowrap rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        View certificate →
      </Link>
    </section>
  );
}
