export type Belt = {
  name: string;
  description: string;
  hex: string;
};

export const BELTS: Belt[] = [
  {
    name: "White Belt",
    description: "New to the martial art — the start of every student's journey.",
    hex: "#e5e7eb",
  },
  {
    name: "Yellow Belt",
    description: "Halfway through the beginner program; begins learning poomsae.",
    hex: "#facc15",
  },
  {
    name: "Orange Belt",
    description: "Final beginner belt — mastering new techniques and 2nd poomsae.",
    hex: "#fb923c",
  },
  {
    name: "Green Belt",
    description: "First intermediate belt — almost a year of training, sparring begins.",
    hex: "#22c55e",
  },
  {
    name: "Purple Belt",
    description: "One of the most challenging belts — over a year of training.",
    hex: "#a78bfa",
  },
  {
    name: "Blue Belt",
    description: "Intermediate belt — complex techniques and building toward advanced ranks.",
    hex: "#3b82f6",
  },
  {
    name: "Brown Belt",
    description: "First advanced belt — renewed motivation and more complex poomsae.",
    hex: "#92400e",
  },
  {
    name: "Red Belt",
    description: "Advanced program — complex Tae Geuk forms and refined technique.",
    hex: "#dc2626",
  },
  {
    name: "Black Stripe Belt",
    description: "Final rank before black belt — mastery of all forms, ~2 years of training.",
    hex: "#1a1a1a",
  },
  {
    name: "Black Belt",
    description: "Culmination of dedication and training — 1st Degree Black Belt.",
    hex: "#000000",
  },
];

/** Black or white, whichever reads better on the given belt colour. */
export function readableTextOn(hex: string): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#1a1a1a" : "#ffffff";
}

export const LEVELS_PER_BELT = 10;
export const TOTAL_LEVELS = BELTS.length * LEVELS_PER_BELT; // 100
export const QUESTIONS_PER_LEVEL = 20;
export const PASS_THRESHOLD = 0.7; // 14 of 20 (or 7 of 10 — see getQuestionsPerLevel)

// Groups questions into path nodes and sets the "boss question" cadence
// (every CHUNK_SIZE-th first-attempt answer) — shared by LevelPath and the
// answer route's boss-eligibility check so both agree on the same cadence.
export const CHUNK_SIZE = 5;

// White Belt levels 1–2 are a shorter on-ramp so new users hit their first
// level-up faster; every other level uses the standard QUESTIONS_PER_LEVEL.
const SHORT_LEVELS = new Set([1, 2]);
const SHORT_LEVEL_QUESTIONS = 10;

export function getQuestionsPerLevel(level: number): number {
  return SHORT_LEVELS.has(level) ? SHORT_LEVEL_QUESTIONS : QUESTIONS_PER_LEVEL;
}

export function getBeltIndexForLevel(level: number): number {
  return Math.min(Math.floor((level - 1) / LEVELS_PER_BELT), BELTS.length - 1);
}

export function getBeltForLevel(level: number): Belt {
  return BELTS[getBeltIndexForLevel(level)]!;
}

export function getLevelWithinBelt(level: number): number {
  return ((level - 1) % LEVELS_PER_BELT) + 1;
}

/** First level of the given belt index (0 -> 1, 1 -> 11, ...). Mirrors web's lib/belts.ts. */
export function levelForBeltIndex(beltIndex: number): number {
  return beltIndex * LEVELS_PER_BELT + 1;
}

// Maps a user level (1–100) to a curriculum difficulty tier (1–11). The
// question bank has 11 tiers (docs/NinjademyProjectK7ExplorationReport.md
// §3-4) but there are only 10 belts, so Black Belt (the last belt) is split
// across two tiers: its first half (within-belt 1–5) serves tier 10, its
// second half (within-belt 6–10) serves tier 11 — otherwise tier 11 content
// would only ever be reachable as the minor "+1 preview" band, never as the
// primary difficulty for any level.
export function getBeltDifficulty(level: number): number {
  const beltIndex = getBeltIndexForLevel(level);
  if (beltIndex < BELTS.length - 1) return beltIndex + 1;
  return getLevelWithinBelt(level) <= 5 ? 10 : 11;
}
