import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { SUBJECTS, XP_PER_LEVEL } from "@/lib/subject-config";
import { getAllSubjectLevels } from "@/lib/queries/subject-levels";
import { getOpenSessions } from "@/lib/queries/sessions";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT } from "@/lib/belts";
import { SubjectTile } from "@/components/kid/subject-tile";
import { StatChip } from "@/components/kid/stat-chip";
import { signOut } from "@/app/(kid)/actions";

export default async function KidDashboardPage() {
  const profile = await getProfile();
  if (!profile) redirect("/sign-in");
  if (profile.role === "parent") redirect("/parent/dashboard");
  if (profile.paused) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-6">
        <p style={{ fontFamily: "var(--font-kid)", fontSize: 18, fontWeight: 700, color: "var(--color-kid-text-secondary)" }}>
          Training is paused by your parent.
        </p>
      </div>
    );
  }

  const supabase = await createClient();
  const [levels, openSessions] = await Promise.all([
    getAllSubjectLevels(supabase, profile.id),
    getOpenSessions(supabase, profile.id),
  ]);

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
  const firstName = profile.name?.split(" ")[0] ?? "ninja";

  // Overall belt: use the math level as the primary indicator
  const mathLevel = levelMap["math"]?.level ?? 1;
  const primaryBelt = getBeltForLevel(mathLevel);

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "20px 16px 32px" }}>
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
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 28 }}>
        <StatChip tone="amber">{`${totalXp} XP`}</StatChip>
        <StatChip tone="brand">{primaryBelt.name}</StatChip>
      </div>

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
            <SubjectTile
              key={subject}
              subject={subject}
              beltName={belt.name}
              levelWithinBelt={levelWithinBelt}
              levelsPerBelt={LEVELS_PER_BELT}
              progressPct={progressPct}
            />
          );
        })}
      </div>

      {/* Sign out */}
      <div style={{ textAlign: "center", marginTop: 32 }}>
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
      </div>
    </div>
  );
}
