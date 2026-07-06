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

type RpcResult<T> = { data: T | null; error: { message: string } | null };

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

  const { data: rows } = (await supabase.rpc("get_random_questions", {
    p_subject: subject,
    p_levels: queryLevels,
    p_types: SUPPORTED_TYPES,
    p_limit: count * 3,
  })) as RpcResult<DBQuestion[]>;

  // Fix 4: fall back to level 1 when no questions exist in the adaptive band
  if (!rows?.length) {
    if (currentLevel === 1) return [];
    const { data: fallback } = (await supabase.rpc("get_random_questions", {
      p_subject: subject,
      p_levels: [1],
      p_types: SUPPORTED_TYPES,
      p_limit: count,
    })) as RpcResult<DBQuestion[]>;
    return (fallback ?? []).map(({ id, type, prompt, options }) => ({
      id, type, prompt, options,
    }));
  }

  const byLevel: Record<number, DBQuestion[]> = {};
  for (const row of rows) {
    (byLevel[row.level] ??= []).push(row);
  }

  if (floorLevel === currentLevel) {
    const ceilPick = (byLevel[ceilLevel] ?? []).slice(0, ceilCount);
    const wantCurrent = count - ceilPick.length;
    const currentPick = (byLevel[currentLevel] ?? []).slice(0, wantCurrent);
    return [...currentPick, ...ceilPick].map(({ id, type, prompt, options }) => ({
      id, type, prompt, options,
    }));
  }

  const floorPick = (byLevel[floorLevel] ?? []).slice(0, floorCount);
  const ceilPick = (byLevel[ceilLevel] ?? []).slice(0, ceilCount);
  const deficit = (floorCount - floorPick.length) + (ceilCount - ceilPick.length);
  const midPick = (byLevel[currentLevel] ?? []).slice(0, midCount + deficit);

  return [...floorPick, ...midPick, ...ceilPick].map(({ id, type, prompt, options }) => ({
    id, type, prompt, options,
  }));
}
