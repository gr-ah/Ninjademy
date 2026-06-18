export type Belt = {
  name: string;
  description: string;
  hex: string;
};

export const BELTS: Belt[] = [
  {
    name: "White Belt",
    description: "New to the martial art — the start of every student's journey.",
    hex: "#FFFFFF",
  },
  {
    name: "Yellow Belt",
    description: "Halfway through the beginner program; begins learning poomsae.",
    hex: "#FFD700",
  },
  {
    name: "Orange Belt",
    description: "Final beginner belt — mastering new techniques and 2nd poomsae.",
    hex: "#FF8C00",
  },
  {
    name: "Green Belt",
    description: "First intermediate belt — almost a year of training, sparring begins.",
    hex: "#228B22",
  },
  {
    name: "Purple Belt",
    description: "One of the most challenging belts — over a year of training.",
    hex: "#6A0DAD",
  },
  {
    name: "Blue Belt",
    description: "Final intermediate belt — complex techniques and preparing for brown.",
    hex: "#0047AB",
  },
  {
    name: "Brown Belt",
    description: "First advanced belt — renewed motivation and more complex poomsae.",
    hex: "#8B4513",
  },
  {
    name: "Red Belt",
    description: "Advanced program — complex Tae Geuk forms and refined technique.",
    hex: "#DC143C",
  },
  {
    name: "Black Tip Belt",
    description: "Final rank before black belt — 7 poomsae learned, ~2 years of training.",
    hex: "#1A1A1A",
  },
  {
    name: "Recommended Black Belt",
    description: "Half red, half black — extremely close to earning black belt.",
    hex: "#111111",
  },
  {
    name: "1st Degree Black Belt",
    description: "Culmination of 3 years of training — 1st Dan Black Belt.",
    hex: "#000000",
  },
];

export const LEVELS_PER_BELT = 10;
export const TOTAL_LEVELS = BELTS.length * LEVELS_PER_BELT; // 110
export const QUESTIONS_PER_LEVEL = 20;
export const PASS_THRESHOLD = 0.8; // 16 of 20

export function getBeltForLevel(level: number): Belt {
  const index = Math.min(Math.floor((level - 1) / LEVELS_PER_BELT), BELTS.length - 1);
  return BELTS[index]!;
}

export function getLevelWithinBelt(level: number): number {
  return ((level - 1) % LEVELS_PER_BELT) + 1;
}

/** Maps a user level (1–110) to a question difficulty tier (1–11). */
export function getBeltDifficulty(level: number): number {
  return Math.min(Math.ceil(level / LEVELS_PER_BELT), BELTS.length);
}
