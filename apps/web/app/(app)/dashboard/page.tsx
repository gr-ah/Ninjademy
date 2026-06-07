import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ResumeBanner } from "@/components/game/resume-banner";
import { SUBJECTS, XP_PER_LEVEL, SUBJECT_CONFIG } from "@/lib/subject-config";

export default async function DashboardPage() {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
  const [{ data: levels }, { data: openSessions }, { data: answeredRows }] = await Promise.all([
    supabase.from("subject_levels").select("*").eq("user_id", user.id),
    supabase
      .from("game_sessions")
      .select("id, subject, started_at")
      .eq("user_id", user.id)
      .is("ended_at", null)
      .order("started_at", { ascending: false }),
    // Only sessions with at least one answered question are resumable
    supabase
      .from("session_questions")
      .select("session_id")
      .not("answered_at", "is", null),
  ]);

  const answeredSessionIds = new Set(answeredRows?.map((r) => r.session_id) ?? []);
  const resumableSessions = (openSessions ?? []).filter((s) => answeredSessionIds.has(s.id));

  const levelMap = Object.fromEntries(
    (levels ?? []).map((l) => [l.subject, l])
  );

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
          return (
            <Link
              key={subject}
              href={`/play/${subject}`}
              className="rounded-md border border-neutral-800 p-4 flex flex-col gap-2 hover:border-brand-600 transition-colors"
            >
              <div className="flex items-start justify-between">
                <span className="text-xs uppercase tracking-widest text-neutral-500">
                  {config.label}
                </span>
                <span className={config.textColor}>
                  <Icon />
                </span>
              </div>
              <span className="text-2xl font-bold text-brand-400">Lv {level}</span>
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
