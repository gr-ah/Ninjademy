import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ResumeBanner } from "@/components/game/resume-banner";
import { SUBJECTS, XP_PER_LEVEL, SUBJECT_CONFIG } from "@/lib/subject-config";
import { getAllSubjectLevels } from "@/lib/queries/subject-levels";
import { getOpenSessions } from "@/lib/queries/sessions";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT } from "@/lib/belts";

export default async function DashboardPage() {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
  const [levels, openSessions] = await Promise.all([
    getAllSubjectLevels(supabase, user.id),
    getOpenSessions(supabase, user.id),
  ]);

  // Only sessions with at least one answered question are resumable.
  // Query is scoped to open session IDs to avoid a full history scan.
  // Falls back to showing all open sessions if the query errors.
  const openIds = openSessions.map((s) => s.id);
  let resumableSessions = openSessions;
  if (openIds.length) {
    const { data: answeredRows } = (await supabase
      .from("session_questions")
      .select("session_id")
      .in("session_id", openIds)
      .not("answered_at", "is", null)) as { data: { session_id: string }[] | null };
    if (answeredRows !== null) {
      const answeredSessionIds = new Set(answeredRows.map((r) => r.session_id));
      resumableSessions = resumableSessions.filter((s) => answeredSessionIds.has(s.id));
    }
  }

  const levelMap = Object.fromEntries(levels.map((l) => [l.subject, l]));

  return (
    <div className="max-w-2xl">
      <ResumeBanner sessions={resumableSessions} />
      <h1 className="text-lg font-semibold mb-4">Your Subjects</h1>
      <div className="grid grid-cols-2 gap-3">
        {SUBJECTS.map((subject) => {
          const lvl = levelMap[subject];
          const xp = lvl?.xp ?? 0;
          const level = lvl?.level ?? 1;
          const xpProgress = xp % XP_PER_LEVEL;
          const config = SUBJECT_CONFIG[subject];
          const { Icon } = config;
          const belt = getBeltForLevel(level);
          const levelWithinBelt = getLevelWithinBelt(level);
          return (
            <Link
              key={subject}
              href={`/play/${subject}`}
              className="rounded-md border border-neutral-800 p-4 flex flex-col gap-2 hover:border-brand-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              <div className="flex items-start justify-between">
                <span className="text-xs uppercase tracking-widest text-neutral-500">
                  {config.label}
                </span>
                <span className={config.textColor}>
                  <Icon />
                </span>
              </div>
              <div>
                <span className="text-xl font-bold text-brand-400">{belt.name}</span>
                <span className="text-xs text-neutral-500 ml-2">Lv {levelWithinBelt}/{LEVELS_PER_BELT}</span>
              </div>
              <p className="text-xs text-neutral-600 leading-snug">{belt.description}</p>
              <div className="flex flex-col gap-1">
                <div className="h-1 w-full rounded-full bg-neutral-800">
                  <div
                    className={`h-1 rounded-full ${config.barColor}`}
                    style={{ width: `${xpProgress}%` }}
                  />
                </div>
                <span className="text-xs text-neutral-500">{xp} XP</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
