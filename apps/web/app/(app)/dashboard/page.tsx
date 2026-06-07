import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { Subject } from "@kol/types";
import { ResumeBanner } from "@/components/game/resume-banner";

const XP_PER_LEVEL = 100;

const SUBJECTS: Subject[] = ["math", "reading", "science", "writing", "coding"];

const SUBJECT_CONFIG: Record<Subject, {
  label: string;
  Icon: () => React.JSX.Element;
  textColor: string;
  barColor: string;
}> = {
  math:    { label: "Math",    Icon: MathIcon,    textColor: "text-brand-400",  barColor: "bg-brand-400" },
  reading: { label: "Reading", Icon: ReadingIcon, textColor: "text-sky-400",    barColor: "bg-sky-400" },
  science: { label: "Science", Icon: ScienceIcon, textColor: "text-violet-400", barColor: "bg-violet-400" },
  writing: { label: "Writing", Icon: WritingIcon, textColor: "text-rose-400",   barColor: "bg-rose-400" },
  coding:  { label: "Coding",  Icon: CodingIcon,  textColor: "text-amber-400",  barColor: "bg-amber-400" },
};

export default async function DashboardPage() {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
  const [{ data: levels }, { data: openSessions }] = await Promise.all([
    supabase.from("subject_levels").select("*").eq("user_id", user.id),
    supabase
      .from("game_sessions")
      .select("id, subject, started_at")
      .eq("user_id", user.id)
      .is("ended_at", null)
      .order("started_at", { ascending: false }),
  ]);

  const levelMap = Object.fromEntries(
    (levels ?? []).map((l) => [l.subject, l])
  );

  return (
    <div className="max-w-2xl">
      <ResumeBanner sessions={openSessions ?? []} />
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

function MathIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M10 4v12M4 10h12" />
    </svg>
  );
}

function ReadingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h5a2 2 0 0 1 2 2v10a2 2 0 0 0-2-2H4V4z" />
      <path d="M16 4h-5a2 2 0 0 0-2 2v10a2 2 0 0 1 2-2h5V4z" />
    </svg>
  );
}

function ScienceIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3h4M9 3v5l-5 9h12l-5-9V3" />
    </svg>
  );
}

function WritingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3l3 3-9.5 9.5H4v-3.5L13.5 3z" />
      <path d="M12 5l3 3" />
    </svg>
  );
}

function CodingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 6l-4 4 4 4M13 6l4 4-4 4" />
      <path d="M11 4l-2 12" />
    </svg>
  );
}
