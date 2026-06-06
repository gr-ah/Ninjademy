import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import type { Subject } from "@kol/types";

const SUBJECTS: Subject[] = ["math", "reading", "science", "writing", "coding"];

export default async function DashboardPage() {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
  const { data: levels } = await supabase
    .from("subject_levels")
    .select("*")
    .eq("user_id", user.id);

  const levelMap = Object.fromEntries(
    (levels ?? []).map((l) => [l.subject, l])
  );

  return (
    <div className="max-w-2xl">
      <h1 className="text-lg font-semibold mb-4">Your Subjects</h1>
      <div className="grid grid-cols-2 gap-3">
        {SUBJECTS.map((subject) => {
          const lvl = levelMap[subject];
          return (
            <div
              key={subject}
              className="rounded-md border border-neutral-800 p-4 flex flex-col gap-1 hover:border-brand-600 transition-colors cursor-pointer"
            >
              <span className="text-xs uppercase tracking-widest text-neutral-500">{subject}</span>
              <span className="text-2xl font-bold text-brand-400">
                {lvl ? `Lv ${lvl.level}` : "Lv 1"}
              </span>
              <span className="text-xs text-neutral-500">{lvl?.xp ?? 0} XP</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
