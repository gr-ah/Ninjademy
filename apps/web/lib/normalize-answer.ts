
const WORD_ORDINALS: Record<string, string> = {
  first:       "1st",  second:     "2nd",  third:      "3rd",
  fourth:      "4th",  fifth:      "5th",  sixth:      "6th",
  seventh:     "7th",  eighth:     "8th",  ninth:      "9th",
  tenth:       "10th", eleventh:   "11th", twelfth:    "12th",
  thirteenth:  "13th", fourteenth: "14th", fifteenth:  "15th",
  sixteenth:   "16th", seventeenth:"17th", eighteenth: "18th",
  nineteenth:  "19th", twentieth:  "20th",
};

const WORD_CARDINALS: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4",
  five: "5", six: "6", seven: "7", eight: "8", nine: "9",
  ten: "10", eleven: "11", twelve: "12", thirteen: "13",
  fourteen: "14", fifteen: "15", sixteen: "16", seventeen: "17",
  eighteen: "18", nineteen: "19", twenty: "20",
};

const WORD_ORD_PATTERN = new RegExp(
  `\\b(${Object.keys(WORD_ORDINALS).join("|")})\\b`,
  "g"
);

const WORD_CARD_PATTERN = new RegExp(
  `\\b(${Object.keys(WORD_CARDINALS).join("|")})\\b`,
  "g"
);

export function normalizeAnswer(raw: string): string {
  let s = raw.trim().toLowerCase();

  // Strip leading/trailing punctuation (periods, commas, exclamation marks, etc.)
  s = s.replace(/^[^\w\s]+|[^\w\s]+$/g, "").trim();

  // Word ordinals → digit ordinals ("fourth" → "4th")
  s = s.replace(WORD_ORD_PATTERN, (m) => WORD_ORDINALS[m] ?? m);

  // Word cardinals → digits ("four" → "4")
  s = s.replace(WORD_CARD_PATTERN, (m) => WORD_CARDINALS[m] ?? m);

  return s;
}
