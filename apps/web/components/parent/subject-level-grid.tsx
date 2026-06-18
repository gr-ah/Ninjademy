import { SUBJECTS, XP_PER_LEVEL, SUBJECT_CONFIG } from "@/lib/subject-config";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT } from "@/lib/belts";

interface SubjectRow {
  subject: string;
  level: number;
  xp: number;
}

export function SubjectLevelGrid({ levels }: { levels: SubjectRow[] }) {
  const levelMap = Object.fromEntries(levels.map((l) => [l.subject, l]));

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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
          <div
            key={subject}
            className="rounded-md border border-neutral-800 p-3 flex flex-col gap-1.5"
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
              <span className="text-lg font-bold text-brand-400">{belt.name}</span>
              <span className="text-xs text-neutral-500 ml-2">Lv {levelWithinBelt}/{LEVELS_PER_BELT}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <div className="h-1 w-full rounded-full bg-neutral-800">
                <div
                  className={`h-1 rounded-full ${config.barColor}`}
                  style={{ width: `${xpProgress}%` }}
                />
              </div>
              <span className="text-xs text-neutral-500">{xp} XP</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
