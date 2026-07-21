import { getProfile } from "@/lib/auth";
import { resolveGameplayUser } from "@/lib/delegate-server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import type { Subject } from "@ninjademy/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { getSubjectLevel } from "@/lib/queries/subject-levels";
import { getOpenSession } from "@/lib/queries/sessions";
import { BeltPath } from "@/components/kid/belt-path";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function SubjectDetailPage({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject } = await params;

  if (!SUBJECTS.includes(subject as Subject)) notFound();

  const gameplay = await resolveGameplayUser();
  if (!gameplay) redirect("/");
  const { userId, supabase } = gameplay;

  const profile = await getProfile();
  if (profile?.paused || profile?.schoolDisabled || profile?.schoolPendingApproval) redirect("/dashboard");

  const [subjectLevel, openSession] = await Promise.all([
    getSubjectLevel(supabase, userId, subject as Subject),
    getOpenSession(supabase, userId, subject as Subject),
  ]);

  const currentLevel = subjectLevel?.level ?? 1;
  const { label } = SUBJECT_CONFIG[subject as Subject];

  return (
    <div
      className="dojo-bg-tatami"
      style={{ minHeight: "100vh", "--dojo-subject": `var(--color-subject-${subject})` } as React.CSSProperties}
    >
      <div style={{ maxWidth: 480, margin: "0 auto", padding: "56px 16px 32px", position: "relative" }}>
        <div style={{ position: "absolute", top: 16, right: 16, zIndex: 1 }}>
          <ThemeToggle variant="kid" />
        </div>

        <Link
          href="/dashboard"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
          style={{ fontSize: 13, fontWeight: 700, color: "var(--color-kid-text-secondary)", textDecoration: "none" }}
        >
          ‹ Back to dojo
        </Link>

        <p style={{ fontWeight: 800, fontSize: 24, color: "var(--color-kid-text)", margin: "12px 0 20px" }}>
          {label}
        </p>

        <BeltPath subject={subject as Subject} currentLevel={currentLevel} />

        <Link
          href={`/play/${subject}`}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-kid)",
            fontSize: 16,
            fontWeight: 700,
            padding: "14px 32px",
            minHeight: 56,
            borderRadius: "var(--kid-radius-pill)",
            background: "var(--color-kid-action, #16a34a)",
            color: "#fff",
            textDecoration: "none",
            marginTop: 24,
          }}
        >
          {openSession ? "Continue training" : "Start training"}
        </Link>
      </div>
    </div>
  );
}
