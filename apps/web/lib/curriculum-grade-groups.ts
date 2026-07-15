import type { Subject } from "@ninjademy/types";
import { SUBJECTS } from "@/lib/subject-config";
import { getBeltDifficulty } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";

export interface GradeGroup {
  grade: string;
  subjects: Subject[];
}

// Groups all 5 subjects by their current curriculum grade band — each
// subject's belt-difficulty tier (lib/belts.ts) maps to a grade via the K-7
// scope in lib/curriculum.ts (docs/NinjademyProjectK7ExplorationReport.md
// §3-4). Missing subjects default to level 1 (tier 1, "K"), same default the
// rest of the parent dashboard uses for subjects with no subject_levels row.
export function groupSubjectsByGrade(levelBySubject: Partial<Record<Subject, number>>): GradeGroup[] {
  const groups: GradeGroup[] = [];
  const indexByGrade = new Map<string, number>();
  for (const subject of SUBJECTS) {
    const level = levelBySubject[subject] ?? 1;
    const grade = getCurriculumTier(subject, getBeltDifficulty(level)).grade;
    const idx = indexByGrade.get(grade);
    if (idx === undefined) {
      indexByGrade.set(grade, groups.length);
      groups.push({ grade, subjects: [subject] });
    } else {
      groups[idx]!.subjects.push(subject);
    }
  }
  return groups;
}

export function gradeLabel(grade: string): string {
  return grade === "K" ? "Kindergarten" : `Grade ${grade.replace("G", "")}`;
}
