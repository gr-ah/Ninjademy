#!/usr/bin/env node
/**
 * Generates supabase/migrations/016_questions_10k.sql using the Anthropic
 * Message Batches API.
 *
 * Submits all 110 requests (5 subjects × 11 tiers × 2 batches) in one batch,
 * polls until complete, then assembles the SQL file.
 *
 * Requires: ANTHROPIC_API_KEY env var
 * Run:      ANTHROPIC_API_KEY=sk-ant-... node scripts/generate-questions-ai.mjs
 * Resume:   if interrupted, re-run — the saved batch ID in scripts/.batch-id is
 *           reused so you don't pay for a second submission.
 * Cost:     ~$1.50–2.50 (50% Batch API discount vs standard API)
 */

import { writeFileSync, readFileSync, existsSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT     = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT      = join(ROOT, 'supabase/migrations/016_questions_10k.sql');
const ID_FILE  = join(ROOT, 'scripts/.batch-id');   // stores batch ID for resume

const API_KEY = process.env.ANTHROPIC_API_KEY;
if (!API_KEY) {
  console.error('Error: ANTHROPIC_API_KEY environment variable is required.');
  process.exit(1);
}

const HEADERS = {
  'x-api-key': API_KEY,
  'anthropic-version': '2023-06-01',
  'anthropic-beta': 'message-batches-2024-09-24',
  'content-type': 'application/json',
};

const SUBJECTS  = ['math', 'reading', 'science', 'writing', 'coding'];
const TIERS     = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const PER_BATCH = 60;   // questions per request
const BATCHES   = 3;    // requests per (subject, tier)
const MIN_VALID = 45;   // minimum valid questions to accept a result

// ── K-7 curriculum scope per subject × tier ───────────────────────────────────
const CURRICULUM = {
  math: {
    1:  'Kindergarten: counting objects 1–20, recognizing and naming basic shapes (circle/square/triangle/rectangle), comparing groups as more/less/equal, ordinal positions (1st/2nd/3rd), sorting by color or size',
    2:  'Grade 1: addition and subtraction facts within 20, place value (tens and ones), comparing two-digit numbers using >, <, =, skip counting by 2s/5s/10s, reading and writing numbers to 100',
    3:  'Grade 2: place value to 1000, addition and subtraction to 100 with regrouping, measuring length in centimeters and inches, reading bar graphs and picture graphs, telling time to the nearest 5 minutes',
    4:  'Grade 3: multiplication facts 0–10, basic division as sharing equally, fractions (½, ⅓, ¼, ⅛) on a number line, area and perimeter of rectangles, telling time and elapsed time',
    5:  'Grade 3–4: multi-digit multiplication (up to 3-digit × 1-digit), comparing and ordering fractions, equivalent fractions, decimal notation for tenths and hundredths, multi-step word problems',
    6:  'Grade 4: long division with and without remainders, decimal addition and subtraction, factors and multiples, prime and composite numbers, classifying angles and triangles',
    7:  'Grade 4–5: multi-digit multiplication and division, fraction addition and subtraction with like and unlike denominators, converting fractions/decimals/percents, calculating area of triangles and parallelograms',
    8:  'Grade 5: fraction multiplication and division, decimal multiplication and division, order of operations (PEMDAS), introduction to the coordinate plane (all 4 quadrants), volume of rectangular prisms',
    9:  'Grade 6: ratios and proportional reasoning, percentages (finding percent of a number, percent change), integers and absolute value, statistical measures (mean/median/mode/range), basic probability',
    10: 'Grade 6–7: writing and evaluating algebraic expressions, solving one-step and two-step equations and inequalities, geometry (area of composite figures, circles), analyzing data distributions',
    11: 'Grade 7: proportional relationships and constant of proportionality, percent applications (tax/tip/discount/interest), surface area and volume of 3D shapes, theoretical vs. experimental probability, statistics with samples and populations',
  },
  reading: {
    1:  'Kindergarten: letter names (uppercase and lowercase), letter-sound correspondences (beginning sounds), recognizing common sight words (the/a/is/it/in/and/to/I), understanding left-to-right directionality, retelling a simple story',
    2:  'Grade 1: CVC word families (cat/hat/sat), short vowel sounds in words, reading simple sentences, identifying story characters and setting, common sight words from Dolch list, beginning and ending sounds',
    3:  'Grade 2: consonant blends (bl/cr/st/tr), long vowel silent-e words (cake/bike/hope), compound words, contractions, identifying the main character\'s problem and solution in a story',
    4:  'Grade 3: common prefixes (un-/re-/pre-/dis-) and suffixes (-ful/-less/-tion/-able), using context clues to determine word meaning, identifying main idea and key details in nonfiction, comparing characters',
    5:  'Grade 3–4: multiple-meaning words, inferring character feelings from text evidence, identifying cause and effect, summarising the beginning/middle/end of a story, distinguishing fiction from nonfiction',
    6:  'Grade 4: similes (like/as comparisons), metaphors, idioms, hyperbole, text structures in nonfiction (chronological/compare-contrast/problem-solution), analyzing how illustrations support text',
    7:  'Grade 4–5: theme vs. main idea, first-person vs. third-person point of view, connotation (words with positive/negative feelings), making text-to-text and text-to-world connections, synthesising information',
    8:  'Grade 5: foreshadowing, flashback, dramatic irony, evaluating author\'s word choice and its effect, drawing conclusions supported by textual evidence, central idea of informational text with supporting details',
    9:  'Grade 6: symbolism, allusion, allegory, analysing the structure of an argument (claim/evidence/reasoning), evaluating credibility of sources, Greek and Latin roots for vocabulary building',
    10: 'Grade 6–7: rhetorical devices (repetition/rhetorical questions/appeal to emotion), close reading of complex texts, analyzing how an author develops a central idea across paragraphs, formal vs. informal register, complex academic vocabulary',
    11: 'Grade 7: tone and mood distinctions, satire and parody, complex inference from implicit textual evidence, analyzing structural choices in nonfiction (why an author organises information a certain way), identifying logical fallacies',
  },
  science: {
    1:  'Kindergarten: the five senses (sight/hearing/touch/taste/smell) and their body organs, types of weather (sunny/rainy/cloudy/snowy/windy), the four seasons and their characteristics, basic needs of plants (water/sunlight/soil) and animals (food/water/shelter)',
    2:  'Grade 1: living vs. non-living things (characteristics of life), the sun as a source of light and heat, day and night caused by Earth\'s rotation, animal habitats (forest/ocean/desert/grassland), parts of a plant (root/stem/leaf/flower)',
    3:  'Grade 2: life cycles of animals (butterfly metamorphosis, frog lifecycle) and plants (seed to adult), three states of matter (solid/liquid/gas) and their properties, magnetic attraction and repulsion, animal classifications (mammal/bird/reptile/amphibian/fish/insect)',
    4:  'Grade 3: producers/consumers/decomposers in ecosystems, food chains and energy flow, animal adaptations to environments, simple machines and mechanical advantage, types of soil and rock layers',
    5:  'Grade 3–4: food webs and interdependence, physical changes (cutting/dissolving/melting) vs. chemical changes (burning/rusting), Earth\'s layers and their characteristics, renewable vs. non-renewable resources, types of landforms',
    6:  'Grade 4: rock cycle and types of rocks (igneous/sedimentary/metamorphic), electric circuits (series and parallel), conductors and insulators, methods of heat transfer (conduction/convection/radiation), steps of the water cycle',
    7:  'Grade 4–5: Newton\'s laws of motion (push/pull/friction/inertia), photosynthesis equation and chlorophyll, types of clouds and precipitation, planets of the solar system in order from the Sun, inherited vs. learned traits',
    8:  'Grade 5: solar system (planets, moons, asteroids, comets), atomic structure basics (protons/neutrons/electrons), evidence of chemical reactions (color change/gas/precipitate/temperature change), properties of mixtures and solutions, speed and velocity',
    9:  'Grade 6: plant and animal cell structures and organelle functions, basic genetics (dominant/recessive traits, Punnett squares), properties of light (reflection/refraction/absorption), properties of sound waves (pitch/volume/frequency/amplitude), biomes of Earth',
    10: 'Grade 6–7: elements, compounds, and mixtures; basic periodic table organisation; chemical formulas for common substances; plate tectonics (continental drift/earthquakes/volcanoes); Earth\'s atmosphere layers and climate systems',
    11: 'Grade 7: DNA structure and the role of genes in protein synthesis, natural selection and evidence of evolution, human body systems in depth (digestive/circulatory/respiratory/nervous/immune/skeletal/muscular) and how they interact',
  },
  writing: {
    1:  'Kindergarten: every sentence begins with a capital letter, every statement ends with a period, spaces between words, recognizing a complete sentence vs. a fragment, high-frequency word spelling (cat/dog/the/is)',
    2:  'Grade 1: question marks at the end of questions, exclamation marks for strong emotion, capitalizing names of people and the word "I", writing sentences with a clear subject and predicate, common spelling patterns',
    3:  'Grade 2: forming regular plurals by adding -s or -es, irregular plurals (men/women/children/feet/teeth), regular past tense (-ed), common irregular past tense verbs (went/saw/ate/ran), using adjectives to describe nouns',
    4:  'Grade 3: using commas to separate items in a list of three or more, writing a paragraph with a topic sentence and supporting details, staying on topic, using coordinating conjunctions (and/but/or/so), proper noun capitalisation (days/months/holidays)',
    5:  'Grade 3–4: commonly confused homophones (their/there/they\'re, your/you\'re, its/it\'s, to/too/two, than/then, affect/effect), irregular past tense verbs, pronoun-antecedent agreement, using quotation marks around direct speech',
    6:  'Grade 4: the seven coordinating conjunctions (FANBOYS), forming compound sentences, apostrophes for possession (singular and plural), avoiding run-on sentences and comma splices, using context to choose precise words',
    7:  'Grade 4–5: subordinating conjunctions (because/although/when/while/if) to form complex sentences, transition words (however/therefore/in addition/as a result), maintaining consistent verb tense throughout a paragraph, sentence variety',
    8:  'Grade 5: independent and dependent clauses, parallel structure in lists and comparisons, choosing precise and vivid verbs and adjectives, avoiding redundancy and wordiness, combining short choppy sentences',
    9:  'Grade 6: semicolons to join independent clauses, colons to introduce lists or explanations, active voice vs. passive voice, writing a strong thesis statement, organising a five-paragraph essay structure',
    10: 'Grade 6–7: integrating quotations and paraphrased evidence, citing sources correctly, distinguishing formal from informal writing, persuasive techniques (emotional appeal/evidence/expert opinion), writing counterarguments and rebuttals',
    11: 'Grade 7: misplaced and dangling modifiers, rhetorical appeals (ethos/pathos/logos) in argument writing, using hedging language (may/might/could/suggests), editorial and opinion writing conventions, strategies for revision and editing',
  },
  coding: {
    1:  'Algorithmic thinking for non-readers: identifying sequences of steps (making a sandwich, brushing teeth), following and giving step-by-step directions, spotting and fixing errors in simple instructions, recognising repeating patterns',
    2:  'Early loops and conditions (conceptual, no code): the idea of repeating an action a set number of times (do X three times), yes/no decisions based on conditions (if it is raining, bring an umbrella), flowchart-style thinking',
    3:  'Intro to programming concepts: variables as labelled boxes that store a value, events as triggers (clicking a button starts an action), understanding Scratch-like block-based code (move/turn/say blocks), simple animation logic',
    4:  'Grade 3 programming: tracing short code to determine output step by step, writing a simple function (named reusable block of steps), identifying bugs in short pseudocode, understanding input → process → output',
    5:  'Python/JS fundamentals (reading and writing): print() statements, variable assignment with = and reading its value, string concatenation, arithmetic operators (+/-/*//%), reading a short 5–8 line program and predicting its output',
    6:  'Loops in code: for loop syntax and range(), while loop with a condition, iterating over a list with a for loop, identifying how many times a loop body executes, using loops to count or accumulate a sum',
    7:  'Functions in depth: defining and calling functions with parameters, return values and using the returned value, understanding local vs. global scope, tracing function calls with specific argument values',
    8:  'Lists and strings: list indexing (zero-based), common list methods (append/remove/len/sort), string methods (upper/lower/strip/split), nested loops (loop inside a loop), tracing programs with multiple variables across several lines',
    9:  'Dictionaries and recursion: creating and accessing dictionaries by key, iterating over dictionary items, understanding recursion (a function that calls itself), tracing recursive calls for factorial or sum problems, base case vs. recursive case',
    10: 'Algorithms and efficiency: trace through bubble sort and selection sort step by step, understand why O(n²) is slower than O(n) for large inputs, binary search concept vs. linear search, choosing the more efficient approach for a given problem size',
    11: 'Object-oriented programming and data structures: defining a class with attributes and methods, creating objects (instances), stacks (LIFO — push/pop), queues (FIFO — enqueue/dequeue), identifying which structure suits a given problem',
  },
};

// ── helpers ───────────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildPrompt(subject, tier, batch) {
  const scope = CURRICULUM[subject][tier];
  const diversity = batch > 1
    ? `IMPORTANT — this is batch ${batch}: generate completely different questions from the previous batches. Cover different sub-topics within the scope and use varied question formats and phrasings.`
    : '';

  return `Generate exactly ${PER_BATCH} quiz questions for students learning ${subject}.

Difficulty tier ${tier} topic scope: ${scope}

${diversity}

Rules:
- Return a JSON array of exactly ${PER_BATCH} objects — no markdown, no code fences, no extra text
- Each object must have these exact fields:
  • "type": "multiple-choice" | "fill-in" | "true-false"
  • "prompt": question text (non-empty string)
  • "options": for multiple-choice only — array of exactly 4 distinct strings; for fill-in and true-false — null
  • "answer": for multiple-choice — must exactly match one of the 4 options; for true-false — exactly "true" or "false"; for fill-in — a short word or phrase
  • "explanation": brief explanation of why the answer is correct (non-empty string)

Target mix across all ${PER_BATCH} questions:
- ~54 multiple-choice (4 unique options each, answer is one of them)
- ~22 fill-in (options: null, short answer)
- ~14 true-false (options: null, answer: "true" or "false")

Vary phrasing — do not start every question the same way. All questions must match the topic scope and difficulty level.`;
}

// custom_id encodes (subject, tier, batch) so results can be mapped back
const makeId  = (subject, tier, batch) => `${subject}-t${tier}-b${batch}`;
const parseId = (id) => {
  const [subject, tStr, bStr] = id.split('-');
  return { subject, tier: parseInt(tStr.slice(1)), batch: parseInt(bStr.slice(1)) };
};

// ── Batch API helpers ─────────────────────────────────────────────────────────
async function submitBatch(requests) {
  const res = await fetch('https://api.anthropic.com/v1/messages/batches', {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({ requests }),
  });
  if (!res.ok) throw new Error(`Batch submit failed ${res.status}: ${await res.text()}`);
  return res.json();                   // { id, processing_status, ... }
}

async function pollBatch(batchId) {
  const res = await fetch(`https://api.anthropic.com/v1/messages/batches/${batchId}`, {
    headers: HEADERS,
  });
  if (!res.ok) throw new Error(`Poll failed ${res.status}: ${await res.text()}`);
  return res.json();                   // { processing_status, request_counts, ... }
}

async function fetchResults(batchId) {
  const res = await fetch(`https://api.anthropic.com/v1/messages/batches/${batchId}/results`, {
    headers: HEADERS,
  });
  if (!res.ok) throw new Error(`Results fetch failed ${res.status}: ${await res.text()}`);
  // Response is JSONL — one JSON object per line
  const text = await res.text();
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

// ── JSON recovery ─────────────────────────────────────────────────────────────
// Scans character-by-character to find where the last complete top-level object
// ends, so we can salvage questions from a response that was cut off mid-JSON.
function findLastCompleteObjectEnd(text) {
  let depth = 0, inString = false, escape = false, lastEnd = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (escape) { escape = false; continue; }
    if (c === '\\' && inString) { escape = true; continue; }
    if (c === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (c === '{') depth++;
    else if (c === '}') { if (--depth === 0) lastEnd = i + 1; }
  }
  return lastEnd;
}

// ── validation ────────────────────────────────────────────────────────────────
// The grader collapses a bare ordinal token ("third", "3rd", "3") to match
// interchangeably, but only when the answer IS that token — an answer like
// "third quadrant" or "third-person narrative" defeats it, since a student's
// correct bare-ordinal reply normalizes to "3" but never matches "3 quadrant".
const ORDINAL_WITH_TRAILING_WORD = new RegExp(
  '\\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|' +
    'eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|' +
    'eighteenth|nineteenth|twentieth|\\d+(?:st|nd|rd|th))(?:-\\w+)?\\s+\\w',
  'i'
);

function isValid(q) {
  if (!q || typeof q !== 'object') return false;
  if (typeof q.prompt !== 'string' || !q.prompt.trim()) return false;
  if (typeof q.answer !== 'string' || !q.answer.trim()) return false;
  if (!['multiple-choice', 'fill-in', 'true-false'].includes(q.type)) return false;
  if (q.type === 'multiple-choice') {
    if (!Array.isArray(q.options) || q.options.length < 2) return false;
    if (new Set(q.options).size !== q.options.length) return false;
    if (!q.options.includes(q.answer)) return false;
  } else {
    if (q.options !== null && q.options !== undefined) return false;
    if (q.type === 'true-false' && q.answer !== 'true' && q.answer !== 'false') return false;
    if (q.type === 'fill-in' && ORDINAL_WITH_TRAILING_WORD.test(q.answer)) return false;
  }
  return true;
}

// Returns { data: Array, recovered: boolean }
function parseResponse(text) {
  const clean = text.replace(/^```[a-z]*\s*/m, '').replace(/\s*```$/m, '').trim();
  try {
    const data = JSON.parse(clean);
    return { data, recovered: false };
  } catch (_) {
    // Response was likely truncated at the token limit — recover complete objects.
    const end = findLastCompleteObjectEnd(clean);
    if (end > 0) {
      const data = JSON.parse(clean.slice(0, end) + ']');
      if (Array.isArray(data) && data.length > 0) return { data, recovered: true };
    }
    throw _;
  }
}

// ── SQL ───────────────────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/'/g, "''");
function toRow(q, subject, level) {
  const opts = Array.isArray(q.options)
    ? `ARRAY[${q.options.map((o) => `'${esc(o)}'`).join(', ')}]`
    : 'NULL';
  const exp = q.explanation ? `'${esc(q.explanation)}'` : 'NULL';
  return `('${subject}', ${level}, '${q.type}', '${esc(q.prompt)}', ${opts}, '${esc(q.answer)}', ${exp})`;
}

// ── main ──────────────────────────────────────────────────────────────────────
async function run() {
  const totalRequests = SUBJECTS.length * TIERS.length * BATCHES;
  console.log('Ninjademy K-7 question generator (Message Batches API)');
  console.log(`Model: claude-haiku-4-5-20251001`);
  console.log(`Requests: ${SUBJECTS.length} subjects × ${TIERS.length} tiers × ${BATCHES} batches = ${totalRequests}`);
  console.log(`Target: ~${totalRequests * PER_BATCH} questions\n`);

  // ── Step 1: submit batch (or reuse saved ID) ────────────────────────────────
  let batchId;

  const savedId = existsSync(ID_FILE) ? readFileSync(ID_FILE, 'utf8').trim() : '';
  if (savedId) {
    batchId = savedId;
    console.log(`Resuming batch ${batchId} (from scripts/.batch-id)\n`);
  } else {
    console.log('Building requests...');
    const requests = [];
    for (const subject of SUBJECTS) {
      for (const tier of TIERS) {
        for (let batch = 1; batch <= BATCHES; batch++) {
          requests.push({
            custom_id: makeId(subject, tier, batch),
            params: {
              model: 'claude-haiku-4-5-20251001',
              max_tokens: 16000,
              messages: [{ role: 'user', content: buildPrompt(subject, tier, batch) }],
            },
          });
        }
      }
    }

    console.log(`Submitting ${requests.length} requests as a single batch...`);
    const batch = await submitBatch(requests);
    batchId = batch.id;
    writeFileSync(ID_FILE, batchId, 'utf8');
    console.log(`Batch submitted: ${batchId}`);
    console.log('Saved to scripts/.batch-id — re-run this script to resume if interrupted.\n');
  }

  // ── Step 2: poll until complete ─────────────────────────────────────────────
  const POLL_INTERVAL_MS = 30_000;   // 30 seconds
  console.log('Polling for completion (every 30 s)...');

  while (true) {
    const status = await pollBatch(batchId);
    const { processing_status: ps, request_counts: rc } = status;

    if (rc) {
      const done = (rc.succeeded ?? 0) + (rc.errored ?? 0) + (rc.expired ?? 0) + (rc.canceled ?? 0);
      console.log(`  Status: ${ps} | ${done}/${totalRequests} done (${rc.succeeded ?? 0} succeeded, ${rc.errored ?? 0} errored)`);
    } else {
      console.log(`  Status: ${ps}`);
    }

    if (ps === 'ended') break;

    if (ps === 'expired' || ps === 'canceled') {
      throw new Error(`Batch ${ps} — delete scripts/.batch-id and re-run.`);
    }

    await sleep(POLL_INTERVAL_MS);
  }

  // ── Step 3: fetch and process results ───────────────────────────────────────
  console.log('\nFetching results...');
  const results = await fetchResults(batchId);
  console.log(`Received ${results.length} result entries.\n`);

  // Group questions by (subject, tier) so we can deduplicate across both batches
  const grouped = {};  // key: `${subject}-${tier}` → Set of seen prompts + array of questions
  for (const subject of SUBJECTS) {
    for (const tier of TIERS) {
      grouped[`${subject}-${tier}`] = { seen: new Set(), questions: [] };
    }
  }

  let succeeded = 0, failed = 0, invalid = 0;

  for (const entry of results) {
    const { custom_id, result } = entry;
    const { subject, tier } = parseId(custom_id);

    if (result.type !== 'succeeded') {
      console.warn(`  SKIP ${custom_id}: ${result.type}${result.error ? ` — ${result.error.message}` : ''}`);
      failed++;
      continue;
    }

    const text = result.message?.content?.[0]?.text ?? '';
    let raw, recovered;
    try {
      const parsed = parseResponse(text);
      if (!Array.isArray(parsed.data)) throw new Error('not an array');
      raw = parsed.data;
      recovered = parsed.recovered;
    } catch (err) {
      console.warn(`  SKIP ${custom_id}: JSON parse failed — ${err.message}`);
      failed++;
      continue;
    }

    const valid = raw.filter(isValid);
    if (valid.length < MIN_VALID) {
      console.warn(`  WARN ${custom_id}: only ${valid.length} valid questions (min ${MIN_VALID})`);
      invalid++;
    }

    const group = grouped[`${subject}-${tier}`];
    let added = 0;
    for (const q of valid) {
      const key = q.prompt.trim().toLowerCase();
      if (!group.seen.has(key)) {
        group.seen.add(key);
        group.questions.push(q);
        added++;
      }
    }
    const tag = recovered ? ' (partial)' : '';
    console.log(`  ${custom_id}: ${valid.length} valid, ${added} unique added${tag}`);
    succeeded++;
  }

  console.log(`\nResults: ${succeeded} succeeded, ${failed} failed, ${invalid} with low question counts`);

  // ── Step 4: assemble SQL ────────────────────────────────────────────────────
  const allRows = [];
  for (const subject of SUBJECTS) {
    for (const tier of TIERS) {
      for (const q of grouped[`${subject}-${tier}`].questions) {
        allRows.push(toRow(q, subject, tier));
      }
    }
  }

  if (allRows.length === 0) {
    throw new Error('No valid questions generated — check errors above.');
  }

  const sql = [
    `-- 016_questions_10k.sql`,
    `-- AUTO-GENERATED by scripts/generate-questions-ai.mjs — do not edit by hand.`,
    `-- Adds ${allRows.length} North America K-7 curriculum-aligned questions`,
    `-- (${PER_BATCH * BATCHES} per tier × ${TIERS.length} tiers × ${SUBJECTS.length} subjects).`,
    `-- Additive migration: does not remove existing questions.`,
    ``,
    `INSERT INTO public.questions (subject, level, type, prompt, options, answer, explanation) VALUES`,
    allRows.join(',\n'),
    `;`,
    ``,
  ].join('\n');

  writeFileSync(OUT, sql, 'utf8');

  // Clean up the saved batch ID — batch is fully processed
  try { unlinkSync(ID_FILE); } catch {}

  console.log(`\n✓ Wrote ${allRows.length} questions → supabase/migrations/016_questions_10k.sql`);
  console.log('Next step: supabase db push  (or paste SQL into Supabase Dashboard → SQL Editor)');
}

run().catch((err) => {
  console.error('\nFatal error:', err.message);
  console.error('If the batch was submitted, scripts/.batch-id contains the ID — re-run to resume.');
  process.exit(1);
});
