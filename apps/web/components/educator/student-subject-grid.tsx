// Read-only clone of components/parent/subject-level-grid.tsx — the parent
// version embeds a "play as this child" trigger (PlayAsSubjectModal), which
// depends on delegate mode. Educators have no delegate/"play as a student"
// mode in this dashboard, so this strips that interaction rather than
// threading a conditional prop through the parent-critical original.
import type { Subject } from "@ninjademy/types";
import { SUBJECTS, XP_PER_LEVEL, SUBJECT_CONFIG } from "@/lib/subject-config";
import { BELTS, getBeltForLevel, getBeltIndexForLevel, getBeltDifficulty, getLevelWithinBelt, LEVELS_PER_BELT, readableTextOn } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";
import { groupSubjectsByGrade, gradeLabel } from "@/lib/curriculum-grade-groups";

function formatSubjectList(labels: string[]): string {
  if (labels.length === 1) return labels[0]!;
  if (labels.length === 2) return `${labels[0]} & ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")} & ${labels[labels.length - 1]}`;
}

interface SubjectRow {
  subject: string;
  level: number;
  xp: number;
}

interface Props {
  levels: SubjectRow[];
}

export function StudentSubjectGrid({ levels }: Props) {
  const levelMap = Object.fromEntries(levels.map((l) => [l.subject, l]));
  const gradeGroups = groupSubjectsByGrade(
    Object.fromEntries(levels.map((l) => [l.subject, l.level])) as Partial<Record<Subject, number>>
  );

  const milestoneSubjectByBelt = new Map<number, { subject: string; levelsToNextBelt: number }>();
  for (const subject of SUBJECTS) {
    const lvl = levelMap[subject];
    const xp = lvl?.xp ?? 0;
    const level = lvl?.level ?? 1;
    const beltIndex = getBeltIndexForLevel(level);
    if (xp === 0 || !BELTS[beltIndex + 1]) continue;
    const levelsToNextBelt = LEVELS_PER_BELT - getLevelWithinBelt(level) + 1;
    const current = milestoneSubjectByBelt.get(beltIndex);
    if (!current || levelsToNextBelt < current.levelsToNextBelt) {
      milestoneSubjectByBelt.set(beltIndex, { subject, levelsToNextBelt });
    }
  }

  return (
    <>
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
          const beltIndex = getBeltIndexForLevel(level);
          const nextBelt = BELTS[beltIndex + 1];
          const levelsToNextBelt = LEVELS_PER_BELT - levelWithinBelt + 1;
          const showMilestone = xp !== 0 && !!nextBelt && milestoneSubjectByBelt.get(beltIndex)?.subject === subject;
          return (
            <div
              key={subject}
              className="bg-kid-surface-raised p-4 flex flex-col gap-2 text-left"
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
                  className="text-sm font-bold text-center px-2.5 py-1 rounded-xl leading-snug"
                  style={{ background: belt.hex, color: readableTextOn(belt.hex) }}
                >
                  {subject === "coding"
                    ? belt.name
                    : `${belt.name} · ${gradeLabel(getCurriculumTier(subject, getBeltDifficulty(level)).grade)}`}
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
              {xp === 0 ? (
                <span
                  className="text-[11px] text-kid-text-tertiary text-center rounded-lg px-2 py-1.5"
                  style={{ border: "1px dashed var(--kid-border)" }}
                >
                  Not started
                </span>
              ) : showMilestone ? (
                <span
                  className="text-[11px] font-semibold rounded-lg px-2 py-1.5"
                  style={{ color: "var(--color-brand-400)", background: "color-mix(in srgb, var(--color-brand-400) 14%, transparent)" }}
                >
                  🎯 {levelsToNextBelt} {levelsToNextBelt === 1 ? "level" : "levels"} to {nextBelt?.name}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      <div
        className="mt-4 flex flex-col gap-1 p-3 text-center"
        style={{ border: "1px dashed var(--kid-border)", borderRadius: 14 }}
      >
        {gradeGroups.map((g) => (
          <p key={g.grade} className="text-[11px] text-kid-text-tertiary">
            {formatSubjectList(g.subjects.map((s) => SUBJECT_CONFIG[s].label))} — {gradeLabel(g.grade)} standards
          </p>
        ))}
      </div>
    </>
  );
}
