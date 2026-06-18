import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject, QuestionType } from "@ninjademy/types";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

export type ClientQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
};

export const SUPPORTED_TYPES: QuestionType[] = [
  "multiple-choice",
  "true-false",
  "fill-in",
];

type DBQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
  level: number;
};

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export async function selectAdaptiveQuestions(
  supabase: DBClient,
  subject: Subject,
  currentLevel: number,
  count: number = 20
): Promise<ClientQuestion[]> {
  const floorLevel = Math.max(1, currentLevel - 1);
  const ceilLevel = currentLevel + 1;

  const floorCount = Math.round(count * 0.2);
  const ceilCount = Math.round(count * 0.2);
  const midCount = count - floorCount - ceilCount;

  const queryLevels =
    floorLevel === currentLevel
      ? [currentLevel, ceilLevel]
      : [floorLevel, currentLevel, ceilLevel];

  const { data: rows } = await supabase
    .from("questions")
    .select("id, type, prompt, options, level")
    .eq("subject", subject)
    .in("level", queryLevels)
    .in("type", SUPPORTED_TYPES)
    .limit(count * 3);

  // Fix 4: fall back to level 1 when no questions exist in the adaptive band
  if (!rows?.length) {
    if (currentLevel === 1) return [];
    const { data: fallback } = await supabase
      .from("questions")
      .select("id, type, prompt, options")
      .eq("subject", subject)
      .eq("level", 1)
      .in("type", SUPPORTED_TYPES)
      .limit(count);
    return (fallback ?? []) as ClientQuestion[];
  }

  const byLevel: Record<number, DBQuestion[]> = {};
  for (const row of rows as DBQuestion[]) {
    (byLevel[row.level] ??= []).push(row);
  }

  const shuffled: Record<number, DBQuestion[]> = {};
  for (const lvl of queryLevels) {
    shuffled[lvl] = shuffle(byLevel[lvl] ?? []);
  }

  if (floorLevel === currentLevel) {
    const ceilPick = (shuffled[ceilLevel] ?? []).slice(0, ceilCount);
    const wantCurrent = count - ceilPick.length;
    const currentPick = (shuffled[currentLevel] ?? []).slice(0, wantCurrent);
    return [...currentPick, ...ceilPick].map(({ id, type, prompt, options }) => ({
      id, type, prompt, options,
    }));
  }

  const floorPick = (shuffled[floorLevel] ?? []).slice(0, floorCount);
  const ceilPick = (shuffled[ceilLevel] ?? []).slice(0, ceilCount);
  const deficit = (floorCount - floorPick.length) + (ceilCount - ceilPick.length);
  const midPick = (shuffled[currentLevel] ?? []).slice(0, midCount + deficit);

  return [...floorPick, ...midPick, ...ceilPick].map(({ id, type, prompt, options }) => ({
    id, type, prompt, options,
  }));
}
