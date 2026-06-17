#!/usr/bin/env node
// Generates supabase/migrations/015_expand_questions.sql.
//
// The original seed (003 coding, 005 others) provides 5 questions/subject/level
// for levels 1-9 (225 total). This adds 105 NEW questions per subject so every
// subject reaches a uniform 15/level across levels 1-10 = 150/subject = 750.
//
// Each subject generator returns a flat list ordered easy -> hard; the builder
// slices it into per-level buckets (10 for levels 1-9, 15 for level 10) and
// stamps each question with its bucket level. Deterministic: re-run any time.
// Only types the game UI supports are emitted: multiple-choice, true-false,
// fill-in.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "supabase/migrations/015_expand_questions.sql");

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const need = (lvl) => (lvl <= 9 ? 10 : 15); // 9*10 + 15 = 105 per subject
const PER_SUBJECT = LEVELS.reduce((a, l) => a + need(l), 0); // 105

// ── deterministic RNG (mulberry32) ─────────────────────────────────────────
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (arr, r) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ── question constructors (level filled in later by the builder) ────────────
const mc = (prompt, options, answer, explanation) => ({ type: "multiple-choice", prompt, options, answer, explanation });
const tf = (prompt, answer, explanation) => ({ type: "true-false", prompt, options: null, answer, explanation });
const fin = (prompt, answer, explanation) => ({ type: "fill-in", prompt, options: null, answer, explanation });

const numOptions = (answer, r) => {
  const set = new Set([answer]);
  for (const d of shuffle([1, -1, 2, -2, 3, 5, 10, -10], r)) {
    if (set.size >= 4) break;
    if (answer + d >= 0) set.add(answer + d);
  }
  while (set.size < 4) set.add(answer + set.size + 3);
  return shuffle([...set], r).map(String);
};

// ── MATH (computed, 12 tiers easy->hard) ─────────────────────────────────────
function math() {
  const out = [];
  const r = rng(101);
  const rnd = (n) => 1 + Math.floor(r() * n);
  const add = (gen, count) => { for (let i = 0, guard = 0; i < count && guard < count * 6; guard++) { const q = gen(); if (q && !out.some((o) => o.prompt === q.prompt)) { out.push(q); i++; } } };
  add(() => { const a = rnd(9), b = rnd(9); return mc(`What is ${a} + ${b}?`, numOptions(a + b, r), String(a + b), `${a} + ${b} = ${a + b}.`); }, 12);
  add(() => { const a = 10 + rnd(10), b = rnd(a - 1); return mc(`What is ${a} − ${b}?`, numOptions(a - b, r), String(a - b), `${a} − ${b} = ${a - b}.`); }, 12);
  add(() => { const a = rnd(90), b = rnd(90); return fin(`Add: ${a} + ${b} = ___`, String(a + b), `${a} + ${b} = ${a + b}.`); }, 12);
  add(() => { const a = rnd(9), b = rnd(9); return mc(`What is ${a} × ${b}?`, numOptions(a * b, r), String(a * b), `${a} groups of ${b} = ${a * b}.`); }, 12);
  add(() => { const b = rnd(9), q = rnd(9); return mc(`What is ${b * q} ÷ ${b}?`, numOptions(q, r), String(q), `${b} × ${q} = ${b * q}, so ${b * q} ÷ ${b} = ${q}.`); }, 12);
  add(() => { const a = 11 + rnd(20), b = rnd(9); return fin(`Multiply: ${a} × ${b} = ___`, String(a * b), `${a} × ${b} = ${a * b}.`); }, 12);
  add(() => { const d = [2, 3, 4, 5, 6][Math.floor(r() * 5)], n = rnd(d - 1); return mc(`What is ${n}/${d} + ${n}/${d}?`, shuffle([`${2 * n}/${d}`, `${n}/${2 * d}`, `${2 * n}/${2 * d}`, `${n}/${d}`], r), `${2 * n}/${d}`, `Same denominator: add the numerators → ${2 * n}/${d}.`); }, 12);
  add(() => { const a = rnd(9), b = rnd(9); const ans = (a / 10 + b / 10).toFixed(1); return mc(`What is 0.${a} + 0.${b}?`, shuffle([ans, (a / 10 + b / 10 + 0.1).toFixed(1), Math.abs(a / 10 - b / 10).toFixed(1), (a / 10 + b / 100).toFixed(2)], r), ans, `0.${a} + 0.${b} = ${ans}.`); }, 12);
  add(() => { const p = [10, 20, 25, 50][Math.floor(r() * 4)], whole = [40, 60, 80, 100, 200][Math.floor(r() * 5)]; const ans = (p / 100) * whole; return mc(`What is ${p}% of ${whole}?`, numOptions(ans, r), String(ans), `${p}% of ${whole} = ${ans}.`); }, 12);
  add(() => { const a = rnd(6), b = rnd(6), c = rnd(6); return mc(`What is ${a} + ${b} × ${c}?`, numOptions(a + b * c, r), String(a + b * c), `Multiply first: ${b} × ${c} = ${b * c}, then + ${a} = ${a + b * c}.`); }, 12);
  add(() => { const x = rnd(12), b = rnd(9); return fin(`Solve for x: x + ${b} = ${x + b}`, String(x), `x = ${x + b} − ${b} = ${x}.`); }, 12);
  add(() => { const x = 2 + rnd(11), m = 2 + rnd(8); return mc(`Solve for x: ${m}x = ${m * x}`, numOptions(x, r), String(x), `x = ${m * x} ÷ ${m} = ${x}.`); }, 12);
  return out;
}

// ── CODING (computed traces + curated concepts, easy->hard) ──────────────────
function coding() {
  const out = [];
  const r = rng(202);
  const concepts = [
    mc("What do we call code that runs steps in order, top to bottom?", ["A sequence", "A color", "A sound", "A pixel"], "A sequence", "Programs run in sequence unless told otherwise."),
    tf("Computers follow instructions exactly as written.", "true", "A computer does exactly what the code says."),
    mc("What is a loop used for?", ["Repeating steps", "Naming a file", "Painting", "Deleting code"], "Repeating steps", "Loops repeat a block of steps."),
    mc("A named box that stores a value is a…", ["variable", "loop", "comment", "pixel"], "variable", "Variables hold reusable values."),
    mc("Which keyword makes a decision?", ["if", "loop", "print", "add"], "if", "`if` runs code only when a condition is true."),
    tf("A comment is a note for people that the computer ignores.", "true", "Comments document code and are not executed."),
    mc("What does a function let you do?", ["Reuse a block of code", "Change screen color", "Slow the computer", "Erase memory"], "Reuse a block of code", "Functions package reusable steps."),
    mc("Which value is a boolean?", ["true", "7", "\"cat\"", "3.5"], "true", "Booleans are only true or false."),
    mc("An ordered list of items is a(n)…", ["array", "if", "loop", "string"], "array", "Arrays hold items in order, by index."),
    mc("Arrays usually start counting at which index?", ["0", "1", "−1", "10"], "0", "Most languages use zero-based indexing."),
    mc("What does `==` check?", ["Equality", "Assignment", "Addition", "A comment"], "Equality", "`==` compares two values for equality."),
    mc("Logical `and` is true only when…", ["both sides are true", "either side is true", "neither side is true", "the number is 0"], "both sides are true", "AND needs both operands true."),
    mc("Finding and fixing errors in code is called…", ["debugging", "looping", "printing", "indexing"], "debugging", "Debugging removes bugs."),
    mc("Logical `or` is true when…", ["at least one side is true", "both sides are false", "neither side is true", "the value is null"], "at least one side is true", "OR is true if either operand is true."),
    mc("A value passed into a function is a(n)…", ["argument", "loop", "pixel", "bug"], "argument", "Arguments supply input to functions."),
    mc("What does `return` do in a function?", ["Sends back a result", "Repeats forever", "Deletes a file", "Adds a comment"], "Sends back a result", "`return` hands a value back to the caller."),
    mc("`not true` evaluates to…", ["false", "true", "0", "null"], "false", "NOT inverts the boolean."),
    mc("Which structure stores key → value pairs?", ["a dictionary", "an array", "a loop", "a boolean"], "a dictionary", "Dictionaries/maps pair keys with values."),
    mc("A function that calls itself is…", ["recursive", "iterative", "boolean", "constant"], "recursive", "Recursion is a function calling itself."),
    mc("Big-O notation describes an algorithm's…", ["efficiency", "color", "author", "file size"], "efficiency", "Big-O describes how runtime grows with input."),
  ];
  out.push(...concepts);
  const rnd = (n) => 1 + Math.floor(r() * n);
  const add = (gen, count) => { for (let i = 0, g = 0; i < count && g < count * 6; g++) { const q = gen(); if (q && !out.some((o) => o.prompt === q.prompt)) { out.push(q); i++; } } };
  add(() => { const a = rnd(9), b = rnd(9); return mc(`After this runs, what is x?\n  x = ${a}\n  x = x + ${b}`, numOptions(a + b, r), String(a + b), `x = ${a}, then ${a} + ${b} = ${a + b}.`); }, 22);
  add(() => { const n = 2 + Math.floor(r() * 23); return mc(`How many times does the body run?\n  for i in range(${n}):\n    print(i)`, numOptions(n, r), String(n), `range(${n}) yields ${n} values (0..${n - 1}).`); }, 22);
  add(() => { const a = rnd(6), b = rnd(6), c = rnd(6); return mc(`What does x hold?\n  x = ${a}\n  x = x + ${b}\n  x = x * ${c}`, numOptions((a + b) * c, r), String((a + b) * c), `(${a} + ${b}) × ${c} = ${(a + b) * c}.`); }, 22);
  add(() => { const a = rnd(20), b = rnd(20); const res = a > b; return tf(`This comparison evaluates to true:\n  ${a} > ${b}`, res ? "true" : "false", `${a} > ${b} is ${res}.`); }, 22);
  return out;
}

// ── READING (word-bank templated, ordered by level) ──────────────────────────
// [word, synonym, antonym, partOfSpeech]
const WORDS = [
  ["big", "large", "small", "adjective"], ["happy", "glad", "sad", "adjective"], ["fast", "quick", "slow", "adjective"],
  ["start", "begin", "end", "verb"], ["cold", "chilly", "hot", "adjective"], ["jump", "leap", "sit", "verb"],
  ["tiny", "small", "huge", "adjective"], ["loud", "noisy", "quiet", "adjective"], ["bright", "shiny", "dull", "adjective"],
  ["empty", "vacant", "full", "adjective"], ["brave", "bold", "afraid", "adjective"], ["calm", "peaceful", "upset", "adjective"],
  ["gather", "collect", "scatter", "verb"], ["ancient", "old", "modern", "adjective"], ["shout", "yell", "whisper", "verb"],
  ["wealthy", "rich", "poor", "adjective"], ["rapid", "swift", "sluggish", "adjective"], ["repair", "fix", "break", "verb"],
  ["silent", "quiet", "loud", "adjective"], ["enormous", "gigantic", "tiny", "adjective"], ["generous", "giving", "stingy", "adjective"],
  ["fragile", "delicate", "sturdy", "adjective"], ["expand", "grow", "shrink", "verb"], ["weary", "tired", "energetic", "adjective"],
  ["abundant", "plentiful", "scarce", "adjective"], ["conceal", "hide", "reveal", "verb"], ["sincere", "genuine", "fake", "adjective"],
  ["timid", "shy", "bold", "adjective"], ["permit", "allow", "forbid", "verb"], ["diligent", "hardworking", "lazy", "adjective"],
  ["hostile", "unfriendly", "friendly", "adjective"], ["vivid", "bright", "faded", "adjective"], ["benevolent", "kind", "cruel", "adjective"],
  ["reluctant", "unwilling", "eager", "adjective"], ["prosper", "thrive", "fail", "verb"], ["obscure", "unclear", "obvious", "adjective"],
  ["meticulous", "careful", "careless", "adjective"], ["resilient", "tough", "fragile", "adjective"], ["diminish", "decrease", "increase", "verb"],
  ["candid", "honest", "deceptive", "adjective"], ["ephemeral", "brief", "permanent", "adjective"], ["gregarious", "sociable", "withdrawn", "adjective"],
  ["austere", "plain", "fancy", "adjective"], ["pragmatic", "practical", "idealistic", "adjective"], ["verbose", "wordy", "concise", "adjective"],
  ["arduous", "difficult", "easy", "adjective"], ["placid", "peaceful", "stormy", "adjective"],
];
function reading() {
  const out = [];
  const r = rng(303);
  const synPool = WORDS.map((w) => w[1]);
  const antPool = WORDS.map((w) => w[2]);
  // Distractors for a synonym question come from the antonym pool (clearly
  // different meanings) and vice versa, to avoid an accidentally-correct option.
  const pick = (pool, syn, ant) => shuffle([...new Set(pool)].filter((x) => x !== syn && x !== ant), r).slice(0, 3);
  WORDS.forEach(([word, syn, ant, pos]) => {
    out.push(mc(`Which word means about the same as "${word}"?`, shuffle([syn, ...pick(antPool, syn, ant)], r), syn, `"${word}" and "${syn}" are synonyms.`));
    out.push(mc(`Which word is the OPPOSITE of "${word}"?`, shuffle([ant, ...pick(synPool, syn, ant)], r), ant, `The antonym of "${word}" is "${ant}".`));
    out.push(mc(`In grammar, the word "${word}" is a(n)…`, shuffle([pos, ...["noun", "verb", "adjective", "adverb"].filter((p) => p !== pos)], r).slice(0, 4).includes(pos) ? shuffle([pos, ...["noun", "verb", "adjective", "adverb"].filter((p) => p !== pos).slice(0, 3)], r) : [pos, "noun", "verb", "adverb"], pos, `"${word}" functions as a ${pos}.`));
  });
  return out;
}

// ── WRITING (grammar: plurals, tense, homophones, capitals, punctuation) ─────
const PLURALS = [
  ["cat", "cats"], ["dog", "dogs"], ["fox", "foxes"], ["bus", "buses"], ["box", "boxes"],
  ["baby", "babies"], ["story", "stories"], ["city", "cities"], ["man", "men"], ["woman", "women"],
  ["child", "children"], ["leaf", "leaves"], ["wolf", "wolves"], ["knife", "knives"], ["foot", "feet"],
  ["tooth", "teeth"], ["mouse", "mice"], ["goose", "geese"], ["potato", "potatoes"], ["hero", "heroes"],
  ["person", "people"], ["cactus", "cacti"], ["fungus", "fungi"], ["datum", "data"],
  ["half", "halves"], ["shelf", "shelves"], ["berry", "berries"], ["church", "churches"],
  ["lady", "ladies"], ["loaf", "loaves"],
];
const PAST = [
  ["walk", "walked"], ["jump", "jumped"], ["play", "played"], ["look", "looked"], ["go", "went"],
  ["run", "ran"], ["eat", "ate"], ["see", "saw"], ["make", "made"], ["take", "took"],
  ["come", "came"], ["give", "gave"], ["draw", "drew"], ["write", "wrote"], ["sing", "sang"],
  ["bring", "brought"], ["catch", "caught"], ["build", "built"], ["teach", "taught"], ["think", "thought"],
  ["buy", "bought"], ["fly", "flew"], ["swim", "swam"], ["begin", "began"],
  ["drive", "drove"], ["ride", "rode"], ["fall", "fell"], ["sleep", "slept"], ["speak", "spoke"], ["win", "won"],
];
const CAP_WORDS = [
  ["Monday", true], ["dog", false], ["Sarah", true], ["pencil", false], ["France", true],
  ["table", false], ["Tuesday", true], ["happy", false], ["July", true], ["river", false],
  ["London", true], ["mountain", false], ["December", true], ["teacher", false], ["Africa", true],
  ["ocean", false], ["Spanish", true], ["language", false], ["Mars", true], ["planet", false],
  ["Pacific", true], ["winter", false], ["October", true], ["water", false],
];
const HOMO = [
  ["The cat licked ___ paws.", ["its", "it's"], "its", "\"its\" shows possession; \"it's\" = \"it is\"."],
  ["___ going to the park.", ["They're", "Their", "There"], "They're", "\"They're\" = \"they are\"."],
  ["Put the book over ___.", ["there", "their", "they're"], "there", "\"There\" refers to a place."],
  ["This is ___ house.", ["their", "there", "they're"], "their", "\"Their\" shows possession."],
  ["___ did you go?", ["Where", "Wear", "Were"], "Where", "\"Where\" asks about a place."],
  ["You ___ supposed to call.", ["were", "where", "wear"], "were", "\"Were\" is a past-tense verb."],
  ["I want to go ___.", ["too", "to", "two"], "too", "\"Too\" means \"also\"."],
  ["She has ___ cats.", ["two", "too", "to"], "two", "\"Two\" is the number 2."],
  ["___ coat is warm.", ["Your", "You're"], "Your", "\"Your\" shows possession."],
  ["___ going to love this.", ["You're", "Your"], "You're", "\"You're\" = \"you are\"."],
  ["Did you ___ that sound?", ["hear", "here"], "hear", "\"Hear\" is what your ears do."],
  ["Come over ___.", ["here", "hear"], "here", "\"Here\" refers to this place."],
  ["We will ___ the gift.", ["accept", "except"], "accept", "\"Accept\" means to receive."],
  ["Everyone came ___ Sam.", ["except", "accept"], "except", "\"Except\" means \"not including\"."],
  ["The rain had no ___ on us.", ["effect", "affect"], "effect", "\"Effect\" is usually a noun (a result)."],
  ["Noise can ___ your focus.", ["affect", "effect"], "affect", "\"Affect\" is usually a verb (to influence)."],
  ["They lost ___ way home.", ["their", "there", "they're"], "their", "Possessive \"their\"."],
  ["Fewer items means ___ waiting.", ["less", "fewer"], "less", "\"Less\" for uncountable amounts (time)."],
  ["There are ___ apples today.", ["fewer", "less"], "fewer", "\"Fewer\" for countable nouns (apples)."],
  ["She is taller ___ her brother.", ["than", "then"], "than", "\"Than\" is used for comparisons."],
  ["We ate, ___ we left.", ["then", "than"], "then", "\"Then\" refers to time/sequence."],
  ["Please ___ the door.", ["close", "clothes"], "close", "\"Close\" means to shut."],
];
const PUNCT = [
  ["whats your name", "What's your name?"], ["i like apples oranges and pears", "I like apples, oranges, and pears."],
  ["lets eat grandma", "Let's eat, Grandma."], ["the sky is blue", "The sky is blue."],
  ["its raining outside", "It's raining outside."], ["wow that is amazing", "Wow, that is amazing!"],
  ["she asked are you ready", "She asked, \"Are you ready?\""], ["dont forget your coat", "Don't forget your coat."],
];
function writing() {
  const out = [];
  const r = rng(404);
  for (const [w, pl] of PLURALS) out.push(fin(`What is the plural of "${w}"?`, pl, `The plural of "${w}" is "${pl}".`));
  for (const [v, pt] of PAST) out.push(fin(`What is the past tense of "${v}"?`, pt, `The past tense of "${v}" is "${pt}".`));
  for (const [w, cap] of CAP_WORDS) out.push(tf(`In the middle of a sentence, should "${w}" begin with a capital letter?`, cap ? "true" : "false", cap ? `"${w}" is a proper noun — always capitalized.` : `"${w}" is a common noun — capitalize only at the start of a sentence.`));
  for (const [frame, opts, ans, exp] of HOMO) out.push(mc(`Choose the correct word: ${frame}`, shuffle(opts, r), ans, exp));
  for (const [bad, good] of PUNCT) out.push(mc("Which sentence is written correctly?", shuffle([good, bad, bad.charAt(0).toUpperCase() + bad.slice(1), bad + "."], r), good, "Check capitalization, punctuation, and apostrophes."));
  return out;
}

// ── SCIENCE (data-driven + curated facts, ordered easy->hard) ────────────────
const ANIMALS = [
  ["dog", "mammal"], ["cat", "mammal"], ["eagle", "bird"], ["robin", "bird"], ["shark", "fish"],
  ["salmon", "fish"], ["frog", "amphibian"], ["snake", "reptile"], ["turtle", "reptile"], ["bee", "insect"],
  ["ant", "insect"], ["whale", "mammal"], ["bat", "mammal"], ["penguin", "bird"], ["spider", "arachnid"],
  ["crocodile", "reptile"], ["owl", "bird"], ["dolphin", "mammal"], ["butterfly", "insect"], ["toad", "amphibian"],
];
const SCIENCE_FACTS = [
  mc("Which of these is a living thing?", ["A tree", "A rock", "A spoon", "A cloud"], "A tree", "Living things grow and need food/water."),
  tf("Plants need sunlight to grow.", "true", "Plants use sunlight to make food."),
  mc("What do we breathe to stay alive?", ["Oxygen", "Sand", "Plastic", "Glass"], "Oxygen", "Animals breathe in oxygen."),
  mc("How many legs does an insect have?", ["6", "4", "8", "2"], "6", "Insects have six legs."),
  mc("Which is a source of light?", ["The Sun", "The Moon", "A mirror", "A shadow"], "The Sun", "The Sun makes its own light; the Moon reflects it."),
  tf("Water can be a solid, liquid, or gas.", "true", "Ice, water, and steam are the three states."),
  mc("Which planet do we live on?", ["Earth", "Mars", "Jupiter", "Venus"], "Earth", "Earth is our home planet."),
  mc("What organ pumps blood through your body?", ["Heart", "Brain", "Lung", "Stomach"], "Heart", "The heart pumps blood."),
  mc("What force pulls objects toward Earth?", ["Gravity", "Magnetism", "Friction", "Light"], "Gravity", "Gravity pulls objects down."),
  mc("What gas do plants release that animals need?", ["Oxygen", "Carbon dioxide", "Nitrogen", "Methane"], "Oxygen", "Photosynthesis releases oxygen."),
  mc("Which is the largest planet in our solar system?", ["Jupiter", "Earth", "Mars", "Mercury"], "Jupiter", "Jupiter is the largest planet."),
  mc("What is the closest star to Earth?", ["The Sun", "Polaris", "Sirius", "The Moon"], "The Sun", "The Sun is our nearest star."),
  mc("Which part of a plant absorbs water from soil?", ["Roots", "Leaves", "Flower", "Petals"], "Roots", "Roots absorb water and nutrients."),
  tf("Sound can travel through empty space.", "false", "Sound needs a medium; space is a vacuum."),
  mc("Animals that eat only plants are called…", ["herbivores", "carnivores", "omnivores", "predators"], "herbivores", "Herbivores eat plants."),
  mc("Which state of matter has a fixed shape?", ["Solid", "Liquid", "Gas", "Plasma"], "Solid", "Solids keep their shape."),
  mc("What is H₂O commonly known as?", ["Water", "Salt", "Oxygen", "Sugar"], "Water", "H₂O is water."),
  mc("What process turns liquid water into vapor?", ["Evaporation", "Condensation", "Freezing", "Melting"], "Evaporation", "Heat evaporates liquid into gas."),
  mc("Which blood cells fight infection?", ["White blood cells", "Red blood cells", "Platelets", "Plasma"], "White blood cells", "White blood cells defend against germs."),
  tf("The Moon produces its own light.", "false", "The Moon reflects sunlight."),
  mc("Which planet is closest to the Sun?", ["Mercury", "Venus", "Earth", "Mars"], "Mercury", "Mercury is the innermost planet."),
  mc("What do we call frozen water falling from clouds?", ["Snow", "Steam", "Fog", "Dew"], "Snow", "Snow is frozen precipitation."),
  mc("Which simple machine is a ramp?", ["Inclined plane", "Lever", "Pulley", "Gear"], "Inclined plane", "A ramp is an inclined plane."),
  mc("What part of the body controls thinking?", ["Brain", "Heart", "Liver", "Lungs"], "Brain", "The brain controls thought."),
  mc("Which of these is a mammal?", ["Whale", "Shark", "Frog", "Eagle"], "Whale", "Whales are mammals that breathe air."),
  mc("Which sense organ detects light?", ["Eyes", "Ears", "Nose", "Skin"], "Eyes", "Eyes detect light to see."),
  mc("What do bees collect from flowers?", ["Nectar", "Sand", "Plastic", "Metal"], "Nectar", "Bees gather nectar to make honey."),
  mc("Which season is usually the coldest?", ["Winter", "Summer", "Spring", "Autumn"], "Winter", "Winter is the coldest season."),
  tf("A magnet attracts iron.", "true", "Magnets attract magnetic metals like iron."),
  mc("What do plants make using sunlight, water, and carbon dioxide?", ["Food (sugar)", "Plastic", "Rocks", "Metal"], "Food (sugar)", "Photosynthesis makes sugar."),
  mc("Which of these is NOT a planet?", ["The Sun", "Mars", "Venus", "Saturn"], "The Sun", "The Sun is a star, not a planet."),
  mc("How many bones does an adult human have?", ["206", "12", "500", "32"], "206", "Adults have 206 bones."),
  tf("Spiders are insects.", "false", "Spiders are arachnids (8 legs), not insects."),
  mc("What causes day and night?", ["Earth rotating", "The Sun moving", "Clouds", "The Moon"], "Earth rotating", "Earth spins on its axis once a day."),
  mc("Which gas do humans breathe out?", ["Carbon dioxide", "Oxygen", "Helium", "Hydrogen"], "Carbon dioxide", "We exhale carbon dioxide."),
  mc("What is the hardest natural substance?", ["Diamond", "Gold", "Iron", "Wood"], "Diamond", "Diamond is the hardest natural material."),
  mc("Which instrument measures temperature?", ["Thermometer", "Ruler", "Scale", "Clock"], "Thermometer", "Thermometers measure temperature."),
  tf("All metals are attracted to magnets.", "false", "Only some metals (like iron) are magnetic."),
  mc("A caterpillar changes into a…", ["butterfly", "spider", "bird", "fish"], "butterfly", "Caterpillars metamorphose into butterflies."),
  mc("What protects your body and is the largest organ?", ["Skin", "Heart", "Liver", "Brain"], "Skin", "Skin is the largest organ."),
  mc("Which of these conducts electricity?", ["Copper", "Rubber", "Wood", "Glass"], "Copper", "Metals like copper conduct electricity."),
  mc("What do we call animals active at night?", ["Nocturnal", "Diurnal", "Aquatic", "Extinct"], "Nocturnal", "Nocturnal animals are active at night."),
  mc("Which natural satellite orbits Earth?", ["The Moon", "The Sun", "Mars", "Venus"], "The Moon", "The Moon orbits Earth."),
  tf("Sound travels as a wave.", "true", "Sound moves in waves through a medium."),
  mc("What do roots, stem, leaves, and flowers belong to?", ["A plant", "An insect", "A rock", "A planet"], "A plant", "Those are parts of a plant."),
  mc("Which force slows a sliding object?", ["Friction", "Gravity", "Magnetism", "Sunlight"], "Friction", "Friction opposes motion between surfaces."),
  mc("What is frozen rain called?", ["Hail", "Steam", "Fog", "Mist"], "Hail", "Hail is frozen precipitation."),
  mc("Which animal group has feathers?", ["Birds", "Fish", "Mammals", "Reptiles"], "Birds", "Feathers are unique to birds."),
  tf("The Earth is the only planet with life that we know of.", "true", "So far, Earth is the only planet known to host life."),
  mc("What do we call a baby frog?", ["Tadpole", "Calf", "Cub", "Chick"], "Tadpole", "Young frogs are tadpoles."),
];
const BODY = [
  ["heart", "pumps blood"], ["lungs", "take in air"], ["brain", "controls the body"], ["stomach", "digests food"],
  ["kidneys", "filter the blood"], ["eyes", "let you see"], ["ears", "let you hear"], ["skin", "protects the body"],
];
const PLANETS = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];
const MATTER = [
  ["ice", "solid"], ["milk", "liquid"], ["steam", "gas"], ["a rock", "solid"], ["juice", "liquid"],
  ["the air we breathe", "gas"], ["a wooden block", "solid"], ["honey", "liquid"], ["water vapor", "gas"], ["a coin", "solid"],
];
// Advanced facts — kept last so they land at the highest levels (8-10).
const SCIENCE_HARD = [
  mc("What is the powerhouse of the cell?", ["Mitochondria", "Nucleus", "Membrane", "Ribosome"], "Mitochondria", "Mitochondria produce the cell's energy."),
  mc("Which gas makes up most of Earth's atmosphere?", ["Nitrogen", "Oxygen", "Carbon dioxide", "Hydrogen"], "Nitrogen", "About 78% of air is nitrogen."),
  mc("A moving object has which kind of energy?", ["Kinetic", "Potential", "Chemical", "Nuclear"], "Kinetic", "Motion is kinetic energy."),
  mc("What is the chemical symbol for oxygen?", ["O", "Ox", "Og", "Oy"], "O", "Oxygen's symbol is O."),
  mc("Which particle has a negative charge?", ["Electron", "Proton", "Neutron", "Nucleus"], "Electron", "Electrons carry negative charge."),
  tf("Photosynthesis happens in the chloroplasts of plant cells.", "true", "Chloroplasts contain chlorophyll."),
  mc("Newton's third law says every action has…", ["an equal and opposite reaction", "no reaction", "a smaller reaction", "a delayed reaction"], "an equal and opposite reaction", "Forces come in equal, opposite pairs."),
  mc("What process splits an atom's nucleus?", ["Nuclear fission", "Fusion", "Oxidation", "Evaporation"], "Nuclear fission", "Fission splits a heavy nucleus."),
  mc("DNA carries the instructions for an organism's…", ["traits", "weather", "gravity", "tides"], "traits", "DNA encodes hereditary traits."),
  tf("Energy can be created out of nothing.", "false", "Energy is conserved — only transformed."),
];
function science() {
  const r = rng(505);
  const groups = ["mammal", "bird", "fish", "reptile", "amphibian", "insect", "arachnid"];
  const art = (w) => ("aeiou".includes(w[0].toLowerCase()) ? "an" : "a");
  const animalQ = ANIMALS.map(([animal, group]) =>
    mc(`Which group does ${art(animal)} ${animal} belong to?`, shuffle([group, ...shuffle(groups.filter((g) => g !== group), r).slice(0, 3)], r), group, `${art(animal) === "an" ? "An" : "A"} ${animal} is ${art(group)} ${group}.`));
  const fns = BODY.map((b) => b[1]);
  const bodyQ = BODY.map(([organ, fn]) =>
    mc(`What is the main job of the ${organ}?`, shuffle([fn, ...shuffle(fns.filter((f) => f !== fn), r).slice(0, 3)], r), fn, `The ${organ} ${fn}.`));
  const matterQ = MATTER.map(([item, state]) =>
    mc(`What state of matter is ${item}?`, shuffle(["solid", "liquid", "gas", "plasma"], r), state, `${item.charAt(0).toUpperCase() + item.slice(1)} is a ${state}.`));
  const planetQ = PLANETS.map((p, i) =>
    mc(`Which planet is ${ORDINAL[i]} from the Sun?`, shuffle([p, ...shuffle(PLANETS.filter((x) => x !== p), r).slice(0, 3)], r), p, `${p} is the ${ORDINAL[i]} planet from the Sun.`));
  // easy (data-driven) → basic facts → mid (planets) → hard, so level rises with difficulty
  return [...animalQ, ...bodyQ, ...matterQ, ...SCIENCE_FACTS, ...planetQ, ...SCIENCE_HARD];
}

// ── assemble ─────────────────────────────────────────────────────────────────
const GENERATORS = { math, reading, science, writing, coding };
const SUBJECTS = ["math", "reading", "science", "writing", "coding"];

const esc = (s) => String(s).replace(/'/g, "''");
const sqlVal = (q, subject, level) => {
  const opts = q.options ? `ARRAY[${q.options.map((o) => `'${esc(o)}'`).join(", ")}]` : "NULL";
  return `('${subject}', ${level}, '${q.type}', '${esc(q.prompt)}', ${opts}, '${esc(q.answer)}', '${esc(q.explanation)}')`;
};

function validate(q, subject, level) {
  const where = `${subject} L${level}: "${q.prompt.slice(0, 40)}"`;
  if (!q.prompt || !q.answer) throw new Error(`Empty prompt/answer — ${where}`);
  if (q.type === "multiple-choice") {
    if (!Array.isArray(q.options) || q.options.length < 2) throw new Error(`MC needs options — ${where}`);
    if (new Set(q.options).size !== q.options.length) throw new Error(`Duplicate options — ${where}`);
    if (!q.options.includes(q.answer)) throw new Error(`Answer "${q.answer}" not in options [${q.options}] — ${where}`);
  } else if (q.type === "true-false") {
    if (q.answer !== "true" && q.answer !== "false") throw new Error(`TF answer must be true/false — ${where}`);
    if (q.options !== null) throw new Error(`TF must have NULL options — ${where}`);
  } else if (q.type === "fill-in") {
    if (q.options !== null) throw new Error(`fill-in must have NULL options — ${where}`);
  } else {
    throw new Error(`Unsupported type ${q.type} — ${where}`);
  }
}

function build() {
  const rows = [];
  const summary = {};
  for (const subject of SUBJECTS) {
    const pool = GENERATORS[subject]();
    // de-dup by prompt, preserve order (easy -> hard)
    const seen = new Set();
    const unique = pool.filter((q) => (seen.has(q.prompt) ? false : seen.add(q.prompt)));
    if (unique.length < PER_SUBJECT) {
      throw new Error(`${subject}: only ${unique.length} unique questions, need ${PER_SUBJECT}`);
    }
    let idx = 0;
    summary[subject] = {};
    for (const level of LEVELS) {
      for (let k = 0; k < need(level); k++) {
        const q = unique[idx++];
        validate(q, subject, level);
        rows.push(sqlVal(q, subject, level));
      }
      summary[subject][level] = need(level);
    }
  }
  return { rows, summary };
}

const { rows } = build();
const total = rows.length;

const header = `-- 015_expand_questions.sql
-- AUTO-GENERATED by scripts/generate-questions.mjs — do not edit by hand.
-- Adds ${total} questions so every subject has a uniform 15/level across
-- levels 1-10 (with the 5/level seed in 003 + 005 → 750 total).

INSERT INTO public.questions (subject, level, type, prompt, options, answer, explanation) VALUES
`;
writeFileSync(OUT, header + rows.join(",\n") + ";\n");

console.log(`Wrote ${total} questions → supabase/migrations/015_expand_questions.sql`);
console.log(`Per subject: ${total / SUBJECTS.length} new (15/level × levels 1-10).`);
console.log(`Existing seed: 225 (5/level, L1-9). Grand total after migration: ${225 + total}.`);
