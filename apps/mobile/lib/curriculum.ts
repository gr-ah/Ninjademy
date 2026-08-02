import type { Subject } from "@ninjademy/types";

export interface CurriculumTier {
  tier: number;
  grade: string;
  topics: string;
}

// Transcribed from docs/NinjademyProjectK7ExplorationReport.md §3-4 — the
// K-7 curriculum scope each question-bank tier (1-11) was generated against.
export const CURRICULUM: Record<Subject, CurriculumTier[]> = {
  math: [
    { tier: 1, grade: "K", topics: "Counting 1–20 · shapes · comparing groups (more/less/equal)" },
    { tier: 2, grade: "G1", topics: "Addition/subtraction within 20 · place value (tens/ones) · skip counting" },
    { tier: 3, grade: "G2", topics: "Place value to 1000 · regrouping · bar graphs · time to 5 min" },
    { tier: 4, grade: "G3", topics: "Multiplication 0–10 · division · fractions ½ ⅓ ¼ · area & perimeter" },
    { tier: 5, grade: "G3–4", topics: "Multi-digit multiplication · fraction comparison · decimals" },
    { tier: 6, grade: "G4", topics: "Long division · decimal +/− · factors & multiples · angles" },
    { tier: 7, grade: "G4–5", topics: "Fraction +/−/×/÷ · fractions↔decimals↔percents · area of polygons" },
    { tier: 8, grade: "G5", topics: "Fraction ×÷ · decimal ×÷ · PEMDAS · coordinate plane · volume" },
    { tier: 9, grade: "G6", topics: "Ratios · proportions · percentages · integers · probability" },
    { tier: 10, grade: "G6–7", topics: "Algebraic expressions · equations · inequalities · statistics" },
    { tier: 11, grade: "G7", topics: "Proportional relationships · percent apps · 3D geometry · samples" },
  ],
  reading: [
    { tier: 1, grade: "K", topics: "Letter names A–Z · letter-sound pairs · sight words (Dolch) · directionality" },
    { tier: 2, grade: "G1", topics: "CVC word families · short vowels · simple sentences · story retelling" },
    { tier: 3, grade: "G2", topics: "Consonant blends · long vowel silent-e · compound words · problem/solution" },
    { tier: 4, grade: "G3", topics: "Prefixes un-/re-/pre-/dis- · suffixes · context clues · main idea" },
    { tier: 5, grade: "G3–4", topics: "Multiple-meaning words · inference · cause & effect · summarising" },
    { tier: 6, grade: "G4", topics: "Similes · metaphors · idioms · nonfiction text structures" },
    { tier: 7, grade: "G4–5", topics: "Theme vs main idea · 1st vs 3rd person · connotation · text connections" },
    { tier: 8, grade: "G5", topics: "Foreshadowing · flashback · irony · author's word choice · central idea" },
    { tier: 9, grade: "G6", topics: "Symbolism · allusion · allegory · argument structure · Greek/Latin roots" },
    { tier: 10, grade: "G6–7", topics: "Rhetorical devices · close reading · formal vs informal register" },
    { tier: 11, grade: "G7", topics: "Tone vs mood · satire · complex inference · logical fallacies" },
  ],
  science: [
    { tier: 1, grade: "K", topics: "Five senses · weather types · seasons · basic needs of plants/animals" },
    { tier: 2, grade: "G1", topics: "Living vs non-living · sun as energy source · day/night · animal habitats" },
    { tier: 3, grade: "G2", topics: "Life cycles · states of matter · magnetism · animal classifications" },
    { tier: 4, grade: "G3", topics: "Producers/consumers/decomposers · food chains · adaptations · simple machines" },
    { tier: 5, grade: "G3–4", topics: "Food webs · physical vs chemical changes · Earth's layers · resources" },
    { tier: 6, grade: "G4", topics: "Rock cycle · electric circuits · conductors/insulators · water cycle" },
    { tier: 7, grade: "G4–5", topics: "Newton's laws · photosynthesis · cloud types · solar system · inherited traits" },
    { tier: 8, grade: "G5", topics: "Solar system (planets/moons/comets) · atomic structure · chemical reactions" },
    { tier: 9, grade: "G6", topics: "Cell structures · genetics · Punnett squares · light waves · sound waves" },
    { tier: 10, grade: "G6–7", topics: "Elements/compounds · periodic table · plate tectonics · Earth's atmosphere" },
    { tier: 11, grade: "G7", topics: "DNA · natural selection · human body systems and their interactions" },
  ],
  writing: [
    { tier: 1, grade: "K", topics: "Capitalization · periods · spaces between words · complete sentences" },
    { tier: 2, grade: "G1", topics: "Question marks · exclamation marks · capitalizing \"I\" and names" },
    { tier: 3, grade: "G2", topics: "Regular plurals (-s/-es) · irregular plurals · past tense (-ed/irregular)" },
    { tier: 4, grade: "G3", topics: "Commas in lists · topic sentences · coordinating conjunctions (FANBOYS)" },
    { tier: 5, grade: "G3–4", topics: "Homophones (their/there, your/you're, its/it's) · pronoun-antecedent agreement" },
    { tier: 6, grade: "G4", topics: "Compound sentences · apostrophes for possession · avoiding run-ons" },
    { tier: 7, grade: "G4–5", topics: "Subordinating conjunctions · transition words · consistent verb tense" },
    { tier: 8, grade: "G5", topics: "Independent/dependent clauses · parallel structure · sentence combining" },
    { tier: 9, grade: "G6", topics: "Semicolons · colons · active vs passive voice · thesis statements" },
    { tier: 10, grade: "G6–7", topics: "Integrating quotations · persuasive techniques · counterarguments" },
    { tier: 11, grade: "G7", topics: "Misplaced modifiers · ethos/pathos/logos · hedging language · revision" },
  ],
  coding: [
    { tier: 1, grade: "K", topics: "Algorithmic thinking: ordered steps, patterns, spotting errors" },
    { tier: 2, grade: "G1", topics: "Repeat N times, yes/no decisions, flowchart thinking" },
    { tier: 3, grade: "G2", topics: "Variables as labelled boxes, events, Scratch/block coding" },
    { tier: 4, grade: "G3", topics: "Code traces, simple functions, input→process→output" },
    { tier: 5, grade: "G3–4", topics: "Python/JS: print, variables, string concatenation, arithmetic" },
    { tier: 6, grade: "G4", topics: "for/while loops, range(), iterating lists, accumulating sums" },
    { tier: 7, grade: "G4–5", topics: "Functions with parameters, return values, local vs global scope" },
    { tier: 8, grade: "G5", topics: "List indexing, list/string methods, nested loops" },
    { tier: 9, grade: "G6", topics: "Dictionaries, recursion, base case vs recursive case" },
    { tier: 10, grade: "G6–7", topics: "Bubble/selection sort, O(n²) vs O(n), binary search" },
    { tier: 11, grade: "G7", topics: "Classes/objects, stacks (LIFO), queues (FIFO)" },
  ],
};

export function getCurriculumTier(subject: Subject, tier: number): CurriculumTier {
  return CURRICULUM[subject][tier - 1]!;
}

// Mirrors apps/web/lib/curriculum-grade-groups.ts's gradeLabel — mobile has
// no equivalent of that file's grade-band grouping (no parent dashboard
// summary yet), so just the label formatter is ported here.
export function gradeLabel(grade: string): string {
  return grade === "K" ? "Kindergarten" : `Grade ${grade.replace("G", "")}`;
}
