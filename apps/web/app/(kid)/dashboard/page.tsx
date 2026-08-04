import type { CSSProperties } from "react";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { SUBJECTS, SUBJECT_CONFIG, XP_PER_LEVEL } from "@/lib/subject-config";
import { getAllSubjectLevels } from "@/lib/queries/subject-levels";
import { getOpenSessions, hasPlayedToday } from "@/lib/queries/sessions";
import { listApprovedAssignmentsForStudent } from "@/lib/queries/assignments";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT } from "@/lib/belts";
import { SubjectProgressCard } from "@/components/kid/subject-progress-card";
import { StatChip } from "@/components/kid/stat-chip";
import { ParentModeButton } from "@/components/kid/parent-mode-button";
import { DeleteAccountButton } from "@/components/kid/delete-account-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOut, updateStudentReminderOptIn } from "@/app/(kid)/actions";
import { getEffectiveProfile } from "@/lib/delegate";
import { isMinor } from "@/lib/age";

// Signing out (rather than a plain link to "/") is required here — middleware
// redirects any authenticated visit to "/" straight back to /dashboard, which
// is this exact blocked screen. Matches /account-disabled's identical
// sign-out-to-escape pattern.
function BlockedScreenSignOut() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        Sign out
      </button>
    </form>
  );
}

export default async function KidDashboardPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");

  const { effectiveProfile, delegateChildId } = await getEffectiveProfile(profile);

  // A delegate parent never sees these — getEffectiveProfile hardcodes all
  // three to false/paused-only-when-real for delegate mode, so the sign-out
  // button below only ever ends an actual student's own session.
  if (effectiveProfile.paused) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-6">
        <p style={{ fontFamily: "var(--font-kid)", fontSize: 18, fontWeight: 700, color: "var(--color-kid-text-secondary)" }}>
          Training is paused by your parent.
        </p>
        <BlockedScreenSignOut />
      </div>
    );
  }

  if (effectiveProfile.schoolDisabled) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-6">
        <p style={{ fontFamily: "var(--font-kid)", fontSize: 18, fontWeight: 700, color: "var(--color-kid-text-secondary)" }}>
          Your school&apos;s access has been disabled. Contact your school for help.
        </p>
        <BlockedScreenSignOut />
      </div>
    );
  }

  if (effectiveProfile.schoolPendingApproval) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-6">
        <p style={{ fontFamily: "var(--font-kid)", fontSize: 18, fontWeight: 700, color: "var(--color-kid-text-secondary)" }}>
          Your school is awaiting approval from Ninjademy. Check back soon!
        </p>
        <BlockedScreenSignOut />
      </div>
    );
  }

  const supabase = await createClient();
  const [levels, openSessions, playedToday, assignments] = await Promise.all([
    getAllSubjectLevels(supabase, effectiveProfile.id),
    getOpenSessions(supabase, effectiveProfile.id),
    hasPlayedToday(supabase, effectiveProfile.id),
    listApprovedAssignmentsForStudent(supabase, effectiveProfile.id),
  ]);
  const incompleteAssignment = assignments.find((a) => a.answeredCount < a.questionCount);

  const levelMap = Object.fromEntries(levels.map((l) => [l.subject, l]));
  const totalXp = levels.reduce((sum, l) => sum + (l.xp ?? 0), 0);

  const openIds = openSessions.map((s) => s.id);
  let resumableSessions = openSessions;
  if (openIds.length) {
    const { data: answeredRows } = (await supabase
      .from("session_questions")
      .select("session_id")
      .in("session_id", openIds)
      .not("answered_at", "is", null)) as { data: { session_id: string }[] | null };
    if (answeredRows !== null) {
      const answeredSet = new Set(answeredRows.map((r) => r.session_id));
      resumableSessions = resumableSessions.filter((s) => answeredSet.has(s.id));
    }
  }

  const resumable = resumableSessions[0];
  const firstName = effectiveProfile.name?.split(" ")[0] ?? "ninja";

  // Self-delete is only offered to an unlinked, over-13 student — a linked
  // account is removed via the parent's own removeChild flow instead.
  const canDeleteOwnAccount =
    effectiveProfile.parent_id === null &&
    !!effectiveProfile.birth_month &&
    !!effectiveProfile.birth_year &&
    !isMinor(effectiveProfile.birth_month, effectiveProfile.birth_year);

  const mathLevel = levelMap["math"]?.level ?? 1;
  const primaryBelt = getBeltForLevel(mathLevel);

  // "Current" subject for the dojo background: whatever's resumable, else
  // whichever subject the student has progressed furthest in, else math.
  const activeSubject =
    resumable?.subject ??
    levels.reduce((best, l) => (l.level > (levelMap[best]?.level ?? 1) ? l.subject : best), "math" as typeof levels[number]["subject"]);
  const activeBelt = getBeltForLevel(levelMap[activeSubject]?.level ?? 1);

  return (
    <div
      className="dojo-bg-tatami"
      style={{
        minHeight: "100vh",
        "--dojo-subject": `var(--color-subject-${activeSubject})`,
        "--dojo-belt": activeBelt.hex,
      } as CSSProperties}
    >
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "20px 16px 32px", position: "relative" }}>
      <div style={{ position: "absolute", top: 20, right: 16, zIndex: 1 }}>
        <ThemeToggle variant="kid" />
      </div>

      {/* Header — mascot + greeting */}
      <div style={{ textAlign: "center", paddingTop: 12, marginBottom: 20 }}>
        <Image
          src="/brand/mochi-logo.svg"
          alt="Mochi"
          width={72}
          height={72}
          style={{ margin: "0 auto 10px" }}
        />
        <p style={{ fontWeight: 800, fontSize: 19, lineHeight: 1.3, marginBottom: 4 }}>
          Welcome back, {firstName}!
        </p>
        <p style={{ fontSize: 13, fontWeight: 400, color: "var(--color-kid-text-secondary)" }}>
          Ready to train?
        </p>
      </div>

      {/* Stat chips */}
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 12 }}>
        <StatChip tone="amber">{`${totalXp} XP`}</StatChip>
        <StatChip tone="brand">{primaryBelt.name}</StatChip>
      </div>

      <div style={{ display: "flex", gap: 16, justifyContent: "center", marginBottom: 28 }}>
        <Link
          href="/leaderboard"
          style={{ fontSize: 12, fontWeight: 700, color: "var(--color-brand-400)", textDecoration: "none" }}
        >
          🏆 Leaderboard
        </Link>
        <Link
          href="/hall-of-fame"
          style={{ fontSize: 12, fontWeight: 700, color: "var(--color-brand-400)", textDecoration: "none" }}
        >
          🥋 Hall of Fame
        </Link>
        <Link
          href="/assignments"
          style={{ fontSize: 12, fontWeight: 700, color: "var(--color-brand-400)", textDecoration: "none" }}
        >
          📋 Assignments
        </Link>
      </div>

      {/* Assignment banner — an assignment from a teacher/parent, sits above
          the daily reminder / resume banners since it's a direct ask from an
          adult rather than a routine nudge. */}
      {incompleteAssignment && (
        <Link
          href={`/assignments/${incompleteAssignment.id}`}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-[var(--kid-radius-card)]"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 16px",
            background: "var(--color-kid-surface)",
            border: "1px solid var(--kid-border-strong)",
            borderRadius: "var(--kid-radius-card)",
            textDecoration: "none",
            marginBottom: 20,
          }}
        >
          <div>
            <p style={{ fontWeight: 800, fontSize: 14, color: "var(--color-kid-text)", marginBottom: 2 }}>
              You have an assignment!
            </p>
            <p style={{ fontSize: 12, color: "var(--color-kid-text-secondary)" }}>
              {SUBJECT_CONFIG[incompleteAssignment.subject].label} — {incompleteAssignment.gradeLabel}
            </p>
          </div>
          <span style={{ fontSize: 20, color: "var(--color-brand-400)" }}>›</span>
        </Link>
      )}

      {/* Daily reminder banner — only when nothing's been played yet today and
          the student hasn't opted out. Sits above the resume banner so the
          two don't compete for attention. */}
      {!playedToday && effectiveProfile.daily_reminder_opt_in && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 16px",
            background: "var(--color-kid-surface)",
            border: "1px solid var(--kid-border-strong)",
            borderRadius: "var(--kid-radius-card)",
            marginBottom: 20,
            gap: 12,
          }}
        >
          <div style={{ flex: 1 }}>
            <p style={{ fontWeight: 800, fontSize: 14, color: "var(--color-kid-text)", marginBottom: 2 }}>
              You haven&apos;t trained today
            </p>
            <p style={{ fontSize: 12, color: "var(--color-kid-text-secondary)", marginBottom: 8 }}>
              Jump in to keep going!
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Link
                href={`/play/${activeSubject}`}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
                style={{ fontSize: 13, fontWeight: 700, color: "var(--color-brand-400)", textDecoration: "none" }}
              >
                Start training →
              </Link>
              <form
                action={async () => {
                  "use server";
                  await updateStudentReminderOptIn(false);
                }}
              >
                <button
                  type="submit"
                  style={{
                    fontSize: 12,
                    color: "var(--color-kid-text-tertiary)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  Don&apos;t remind me
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Resume banner */}
      {resumable && (
        <Link
          href={`/play/${resumable.subject}`}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-[var(--kid-radius-card)]"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 16px",
            background: "var(--color-kid-surface)",
            border: "1px solid var(--kid-border-strong)",
            borderRadius: "var(--kid-radius-card)",
            textDecoration: "none",
            marginBottom: 20,
          }}
        >
          <div>
            <p style={{ fontWeight: 800, fontSize: 14, color: "var(--color-kid-text)", marginBottom: 2 }}>
              Continue {resumable.subject}
            </p>
            <p style={{ fontSize: 12, color: "var(--color-kid-text-secondary)" }}>
              Pick up where you left off
            </p>
          </div>
          <span style={{ fontSize: 20, color: "var(--color-brand-400)" }}>›</span>
        </Link>
      )}

      {/* Subject grid */}
      <p
        style={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.1em",
          color: "var(--color-kid-text-tertiary)",
          textTransform: "uppercase",
          marginBottom: 12,
        }}
      >
        Choose your dojo
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, 1fr)",
          gap: 12,
        }}
      >
        {SUBJECTS.map((subject) => {
          const lvl = levelMap[subject];
          const level = lvl?.level ?? 1;
          const xp = lvl?.xp ?? 0;
          const belt = getBeltForLevel(level);
          const levelWithinBelt = getLevelWithinBelt(level);
          const progressPct = ((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100;
          return (
            <SubjectProgressCard
              key={subject}
              subject={subject}
              beltName={belt.name}
              levelWithinBelt={levelWithinBelt}
              levelsPerBelt={LEVELS_PER_BELT}
              progressPct={progressPct}
              currentLevel={level}
            />
          );
        })}
      </div>

      {/* Bottom actions */}
      <div style={{ textAlign: "center", marginTop: 32, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        {delegateChildId ? (
          <ParentModeButton />
        ) : (
          <form action={signOut}>
            <button
              type="submit"
              style={{
                fontSize: 12,
                color: "var(--color-kid-text-tertiary)",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "4px 8px",
              }}
            >
              Sign out
            </button>
          </form>
        )}
        {!delegateChildId && canDeleteOwnAccount && <DeleteAccountButton />}
      </div>
    </div>
    </div>
  );
}
