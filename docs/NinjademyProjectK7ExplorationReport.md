# Ninjademy Project K-7 Exploration Report

**Date:** 2026-06-19  
**Purpose:** Research findings and outcomes for scaling the question bank from 750 to 10,000+ North American K-7 curriculum-aligned questions.

---

## 1. Question Bank — Before & After

| | Before | After |
|---|---|---|
| Total questions | 750 | **10,226** |
| Questions per (subject, tier) | 15 | **~178** |
| Tiers covered | 1–10 | **1–11** |
| Adaptive pool (60% band, 20-Q session) | 9 Q — repeats immediately | **107 Q — meaningful variety** |
| Source | Template script | AI batch generation |

### Current Distribution by Subject

```
         Questions in DB (016_questions_10k.sql + prior seeds)

Math     ████████████████████████████████████ ~2,050
Reading  ████████████████████████████████████ ~2,040
Science  ████████████████████████████████████ ~2,030
Writing  ████████████████████████████████████ ~2,000
Coding   ████████████████████████████████████ ~2,106
                                              ──────
                                              10,226
```

### Question Type Breakdown

```mermaid
pie title Question Types (016_questions_10k — 9,821 questions)
    "multiple-choice" : 5893
    "fill-in" : 2396
    "true-false" : 1532
```

### Questions per Tier (per subject, approximate)

```
Tier  1  ████████████████  ~178
Tier  2  ████████████████  ~175
Tier  3  ████████████████  ~176
Tier  4  ████████████████  ~174
Tier  5  ████████████████  ~177
Tier  6  ████████████████  ~175
Tier  7  ████████████████  ~175
Tier  8  ████████████████  ~176
Tier  9  ████████████████  ~177
Tier 10  ████████████████  ~176
Tier 11  ████████████████  ~178
         0    50   100  150  200
```

---

## 2. How the Adaptive Engine Uses Questions

`selectAdaptiveQuestions` in `apps/web/lib/questions.ts` queries a **20/60/20 band**:

- 20% from `tier − 1` (solidifies prior mastery)
- 60% from `tier` (current level reinforcement)
- 20% from `tier + 1` (preview of next level)

```mermaid
graph LR
    A["tier − 1<br/>20%<br/>~36 Q"] --> S["Session<br/>20 questions"]
    B["tier<br/>60%<br/>~107 Q"] --> S
    C["tier + 1<br/>20%<br/>~36 Q"] --> S
```

### Belt → Difficulty Tier Mapping (`apps/web/lib/belts.ts`)

```ts
getBeltDifficulty(userLevel) = Math.min(Math.ceil(userLevel / 10), 11)
```

| User levels | Tier | Belt |
|---|---|---|
| 1–10 | 1 | White Belt |
| 11–20 | 2 | Yellow Belt |
| 21–30 | 3 | Orange Belt |
| 31–40 | 4 | Green Belt |
| 41–50 | 5 | Blue Belt |
| 51–60 | 6 | Purple Belt |
| 61–70 | 7 | Brown Belt |
| 71–80 | 8 | Red Belt |
| 81–90 | 9 | Red-Black Belt |
| 91–100 | 10 | Deputy Black Belt |
| 101–110 | 11 | 1st Degree Black Belt |

---

## 3. Non-Coding Subjects — K-7 Curriculum Scope

### Math

```
Tier  Grade  Core Topics
────  ─────  ────────────────────────────────────────────────────────────────
  1   K      Counting 1–20 · shapes · comparing groups (more/less/equal)
  2   G1     Addition/subtraction within 20 · place value (tens/ones) · skip counting
  3   G2     Place value to 1000 · regrouping · bar graphs · time to 5 min
  4   G3     Multiplication 0–10 · division · fractions ½ ⅓ ¼ · area & perimeter
  5   G3–4   Multi-digit multiplication · fraction comparison · decimals
  6   G4     Long division · decimal +/− · factors & multiples · angles
  7   G4–5   Fraction +/−/×/÷ · fractions↔decimals↔percents · area of polygons
  8   G5     Fraction ×÷ · decimal ×÷ · PEMDAS · coordinate plane · volume
  9   G6     Ratios · proportions · percentages · integers · probability
 10   G6–7   Algebraic expressions · equations · inequalities · statistics
 11   G7     Proportional relationships · percent apps · 3D geometry · samples
```

### Reading

```
Tier  Grade  Core Topics
────  ─────  ────────────────────────────────────────────────────────────────
  1   K      Letter names A–Z · letter-sound pairs · sight words (Dolch) · directionality
  2   G1     CVC word families · short vowels · simple sentences · story retelling
  3   G2     Consonant blends · long vowel silent-e · compound words · problem/solution
  4   G3     Prefixes un-/re-/pre-/dis- · suffixes · context clues · main idea
  5   G3–4   Multiple-meaning words · inference · cause & effect · summarising
  6   G4     Similes · metaphors · idioms · nonfiction text structures
  7   G4–5   Theme vs main idea · 1st vs 3rd person · connotation · text connections
  8   G5     Foreshadowing · flashback · irony · author's word choice · central idea
  9   G6     Symbolism · allusion · allegory · argument structure · Greek/Latin roots
 10   G6–7   Rhetorical devices · close reading · formal vs informal register
 11   G7     Tone vs mood · satire · complex inference · logical fallacies
```

### Science

```
Tier  Grade  Core Topics
────  ─────  ────────────────────────────────────────────────────────────────
  1   K      Five senses · weather types · seasons · basic needs of plants/animals
  2   G1     Living vs non-living · sun as energy source · day/night · animal habitats
  3   G2     Life cycles · states of matter · magnetism · animal classifications
  4   G3     Producers/consumers/decomposers · food chains · adaptations · simple machines
  5   G3–4   Food webs · physical vs chemical changes · Earth's layers · resources
  6   G4     Rock cycle · electric circuits · conductors/insulators · water cycle
  7   G4–5   Newton's laws · photosynthesis · cloud types · solar system · inherited traits
  8   G5     Solar system (planets/moons/comets) · atomic structure · chemical reactions
  9   G6     Cell structures · genetics · Punnett squares · light waves · sound waves
 10   G6–7   Elements/compounds · periodic table · plate tectonics · Earth's atmosphere
 11   G7     DNA · natural selection · human body systems and their interactions
```

### Writing

```
Tier  Grade  Core Topics
────  ─────  ────────────────────────────────────────────────────────────────
  1   K      Capitalization · periods · spaces between words · complete sentences
  2   G1     Question marks · exclamation marks · capitalizing "I" and names
  3   G2     Regular plurals (-s/-es) · irregular plurals · past tense (-ed/irregular)
  4   G3     Commas in lists · topic sentences · coordinating conjunctions (FANBOYS)
  5   G3–4   Homophones (their/there, your/you're, its/it's) · pronoun-antecedent agreement
  6   G4     Compound sentences · apostrophes for possession · avoiding run-ons
  7   G4–5   Subordinating conjunctions · transition words · consistent verb tense
  8   G5     Independent/dependent clauses · parallel structure · sentence combining
  9   G6     Semicolons · colons · active vs passive voice · thesis statements
 10   G6–7   Integrating quotations · persuasive techniques · counterarguments
 11   G7     Misplaced modifiers · ethos/pathos/logos · hedging language · revision
```

---

## 4. Coding Subject — K-7 Curriculum Scope

| Tier | ~Grade | Topics |
|------|--------|--------|
| 1 | K | Algorithmic thinking: ordered steps, patterns, spotting errors |
| 2 | G1 | Repeat N times, yes/no decisions, flowchart thinking |
| 3 | G2 | Variables as labelled boxes, events, Scratch/block coding |
| 4 | G3 | Code traces, simple functions, input→process→output |
| 5 | G3–4 | Python/JS: print, variables, string concatenation, arithmetic |
| 6 | G4 | for/while loops, range(), iterating lists, accumulating sums |
| 7 | G4–5 | Functions with parameters, return values, local vs global scope |
| 8 | G5 | List indexing, list/string methods, nested loops |
| 9 | G6 | Dictionaries, recursion, base case vs recursive case |
| 10 | G6–7 | Bubble/selection sort, O(n²) vs O(n), binary search |
| 11 | G7 | Classes/objects, stacks (LIFO), queues (FIFO) |

---

## 5. Question Schema

```sql
create table public.questions (
  id          uuid primary key default gen_random_uuid(),
  subject     subject not null,       -- enum: math, reading, science, writing, coding
  level       integer not null,       -- difficulty tier 1–11
  type        question_type not null, -- multiple-choice | fill-in | true-false
  prompt      text not null,
  options     text[],                 -- null for fill-in and true-false
  answer      text not null,          -- never sent to client
  explanation text,                   -- never sent to client
  created_at  timestamptz not null default now()
);
-- Index on (subject, level) for adaptive band queries
```

### Question Types

| Type | `options` | `answer` | UI |
|---|---|---|---|
| `multiple-choice` | Array of 4 strings | One of the 4 options | ✅ |
| `true-false` | null | `"true"` or `"false"` | ✅ |
| `fill-in` | null | Short word/phrase | ✅ |
| `drag-drop` | — | — | ❌ defined in schema, not generated |

---

## 6. Generation Script (`scripts/generate-questions-ai.mjs`)

| Parameter | Value |
|---|---|
| Model | `claude-haiku-4-5-20251001` |
| API | Anthropic Message Batches (50% discount) |
| Requests | 5 subjects × 11 tiers × 3 batches = **165** |
| Questions per request | 60 |
| Target | 9,900 |
| Actual output | **9,821** |
| Estimated cost | ~$3–5 |
| Runtime | ~5 min |

### Re-running / topping up

```bash
# Full regeneration (new batch, overwrites 016)
ANTHROPIC_API_KEY=sk-ant-... node scripts/generate-questions-ai.mjs

# Targeted top-up — set SUBJECTS/TIERS at top of script, change OUT filename
# Example: writing tier 2 only → 017_questions_addl.sql
SUBJECTS = ['writing']
TIERS    = [2]
BATCHES  = 1
OUT      = 'supabase/migrations/017_questions_addl.sql'
```

---

## 7. Key Files

| File | Purpose |
|---|---|
| `supabase/migrations/001_initial_schema.sql` | Questions table schema + RLS |
| `supabase/migrations/016_questions_10k.sql` | 9,821 AI-generated questions (K-7, all subjects) |
| `scripts/generate-questions-ai.mjs` | Anthropic Batches API generator — rerun to add more |
| `scripts/generate-questions.mjs` | Legacy template-based generator (capped at ~750 unique) |
| `apps/web/lib/questions.ts` | `selectAdaptiveQuestions` — 20/60/20 band logic |
| `apps/web/lib/belts.ts` | `getBeltDifficulty` — user level → tier 1–11 |
| `packages/types/src/index.ts` | `QuestionType`, `Subject` types |
