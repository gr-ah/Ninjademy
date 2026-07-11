import { SUBJECTS, XP_PER_LEVEL, SUBJECT_CONFIG } from "@/lib/subject-config";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT, readableTextOn } from "@/lib/belts";

interface SubjectRow {
  subject: string;
  level: number;
  xp: number;
}

export function SubjectLevelGrid({ levels }: { levels: SubjectRow[] }) {
  const levelMap = Object.fromEntries(levels.map((l) => [l.subject, l]));

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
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
            className="bg-kid-surface-raised p-4 flex flex-col gap-2"
            style={{ border: "1px solid var(--kid-border)", borderRadius: 18 }}
          >
            <div className="flex items-start justify-between">
              <span className="text-xs uppercase tracking-widest text-kid-text-tertiary">
                {config.label}
              </span>
              <span className={config.textColor}>
                <Icon />
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-sm font-bold px-2 py-0.5 rounded-full whitespace-nowrap"
                style={{ background: belt.hex, color: readableTextOn(belt.hex) }}
              >
                {belt.name}
              </span>
              <span className="text-xs text-kid-text-tertiary">Lv {levelWithinBelt}/{LEVELS_PER_BELT}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <div className="h-1 w-full rounded-full bg-kid-surface-sunken">
                <div
                  className={`h-1 rounded-full ${config.barColor}`}
                  style={{ width: `${xpProgress}%` }}
                />
              </div>
              <span className="text-xs text-kid-text-tertiary">{xp} XP</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
