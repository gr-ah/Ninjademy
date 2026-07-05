import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { Subject } from "@ninjademy/types";
import { getEffectiveProfile } from "@/lib/delegate";
import { getAllSubjectLevels } from "@/lib/queries/subject-levels";
import { getHallOfFame } from "@/lib/queries/leaderboard";
import { SUBJECT_CONFIG } from "@/lib/subject-config";
import { HallOfFameList } from "@/components/kid/hall-of-fame-list";

const VALID_SUBJECTS: Subject[] = ["math", "reading", "science", "writing", "coding"];

function pillStyle(active: boolean): React.CSSProperties {
  return {
    display: "inline-block",
    padding: "6px 12px",
    borderRadius: "var(--kid-radius-pill)",
    fontSize: 12,
    fontWeight: 700,
    textDecoration: "none",
    border: active ? "1px solid var(--color-brand-400)" : "1px solid var(--kid-border-strong)",
    background: active ? "var(--color-brand-400)" : "var(--color-kid-surface)",
    color: active ? "#fff" : "var(--color-kid-text-secondary)",
  };
}

export default async function HallOfFamePage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/");

  const { effectiveProfile } = await getEffectiveProfile(profile);

  const params = await searchParams;
  const supabase = await createClient();
  const levels = await getAllSubjectLevels(supabase, effectiveProfile.id);
  const levelMap = Object.fromEntries(levels.map((l) => [l.subject, l]));

  // Default to whichever subject the student has progressed furthest in.
  const defaultSubject = levels.reduce(
    (best, l) => (l.level > (levelMap[best]?.level ?? 1) ? (l.subject as Subject) : best),
    "math" as Subject
  );
  const subject: Subject = VALID_SUBJECTS.includes(params.subject as Subject)
    ? (params.subject as Subject)
    : defaultSubject;

  const entries = await getHallOfFame(supabase, subject);

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "20px 16px 32px" }}>
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <Link
          href="/dashboard"
          style={{ fontSize: 12, color: "var(--color-kid-text-tertiary)", textDecoration: "none" }}
        >
          ‹ Back
        </Link>
        <p style={{ fontWeight: 800, fontSize: 19, marginTop: 8 }}>🥋 Hall of Fame</p>
      </div>

      <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap", marginBottom: 20 }}>
        {Object.entries(SUBJECT_CONFIG).map(([key, config]) => (
          <Link key={key} href={`/hall-of-fame?subject=${key}`} style={pillStyle(subject === key)}>
            {config.label}
          </Link>
        ))}
      </div>

      <HallOfFameList entries={entries} subjectLabel={SUBJECT_CONFIG[subject].label} />
    </div>
  );
}
