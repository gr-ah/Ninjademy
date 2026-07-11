-- Fix factually incorrect answers and vague/misleading prompts found while
-- auditing 016_questions_10k.sql against the K-7 curriculum scope.
-- Rows are matched by (subject, level, type, prompt) — the same convention as
-- migrations 027 and 028 — because 016's ids are generated at insert time.

-- ── Confirmed wrong true/false answers ─────────────────────────────────────

-- "only" makes this false: plants also reproduce vegetatively (runners,
-- tubers, cuttings), not solely through flowers.
UPDATE public.questions
SET answer = 'false',
    explanation = 'Flowers let many plants make seeds, but plants can also grow new plants from runners, tubers, bulbs, and cuttings, so flowers are not the only way.'
WHERE subject = 'science' AND level = 2 AND type = 'true-false'
  AND prompt = 'Flowers are the only part of a plant that can make new plants.';

-- Not all physical changes reverse easily (cutting paper, shattering glass);
-- also contradicted its own sibling item which is answered 'false'.
UPDATE public.questions
SET answer = 'false',
    explanation = 'Many physical changes can be reversed (melting and refreezing), but some cannot easily be undone, such as cutting paper or shattering glass.'
WHERE subject = 'science' AND level = 5 AND type = 'true-false'
  AND prompt = 'True or False: A physical change can always be reversed.';

-- Intraplate earthquakes occur far from plate edges; the word "only" is false
-- (the original explanation even hedges with "primarily").
UPDATE public.questions
SET answer = 'false',
    explanation = 'Most earthquakes happen at plate boundaries, but intraplate earthquakes can also occur in the middle of a plate, so "only" is incorrect.'
WHERE subject = 'science' AND level = 10 AND type = 'true-false'
  AND prompt = 'Earthquakes can only occur at the edges of tectonic plates.';

-- Many genes code for functional RNA (rRNA, tRNA) or only regulate other
-- genes; "all" is false (the original explanation admits "some genes regulate").
UPDATE public.questions
SET answer = 'false',
    explanation = 'Many genes code for proteins, but others code for functional RNA (such as rRNA and tRNA) or only regulate other genes, so not all genes code for proteins.'
WHERE subject = 'science' AND level = 11 AND type = 'true-false'
  AND prompt = 'All genes code for the production of proteins.';

-- 843 / 9 = 93.67, not 93 (the original explanation self-admits it is wrong).
UPDATE public.questions
SET answer = 'false',
    explanation = '843 ÷ 9 = 93.67 (9 × 93 = 837), so the statement is false.'
WHERE subject = 'math' AND level = 7 AND type = 'true-false'
  AND prompt = '843 ÷ 9 = 93';

-- Circumference = 2πr = 2 × 3.14 × 5 ≈ 31.4, not 30.14.
UPDATE public.questions
SET answer = 'false',
    explanation = 'Circumference = 2πr = 2 × 3.14 × 5 ≈ 31.4 units, not 30.14, so the statement is false.'
WHERE subject = 'math' AND level = 10 AND type = 'true-false'
  AND prompt = 'The circumference of a circle with radius 5 is approximately 30.14 units.';

-- Adjectives can also follow the noun as predicate adjectives ("The sky is
-- blue"); contradicted its own sibling item answered 'true'.
UPDATE public.questions
SET answer = 'false',
    explanation = 'Adjectives often come before the noun, but predicate adjectives follow a linking verb, as in "The sky is blue", so "always before" is incorrect.'
WHERE subject = 'writing' AND level = 3 AND type = 'true-false'
  AND prompt = 'Adjectives always come before the noun they describe.';

-- ── Vague / misleading prompts reworded to be defensible ───────────────────

-- Only true for AVERAGE velocity over a round trip; the bare wording is
-- misleading. Speed vs. velocity is also above the tier-8 (G5) scope, but the
-- item is salvageable once scoped to a round trip.
UPDATE public.questions
SET prompt = 'True or False: An object can have a high average speed but zero average velocity over a round trip.',
    explanation = 'Over a round trip the object returns to its start, so its average velocity (displacement ÷ time) is zero even though its average speed (distance ÷ time) is high.'
WHERE subject = 'science' AND level = 8 AND type = 'true-false'
  AND prompt = 'True or False: An object can have high speed but zero velocity.';

-- Evolution can occur through genetic drift without environmental pressure;
-- the claim only holds for natural selection specifically.
UPDATE public.questions
SET prompt = 'Natural selection requires environmental pressure or changes to occur.',
    explanation = 'Natural selection depends on differential survival driven by environmental conditions; without selective pressure it cannot act (though evolution can still occur via genetic drift).'
WHERE subject = 'science' AND level = 11 AND type = 'true-false'
  AND prompt = 'Evolution requires environmental pressure or changes to occur.';

-- "un-" is a Germanic/Old English prefix, not Latin (the Latin equivalent is
-- "in-"). This matters in a tier explicitly about Greek/Latin roots.
UPDATE public.questions
SET prompt = 'The prefix ''un-'' reverses or negates the meaning of a word.',
    explanation = 'The prefix ''un-'' negates or reverses word meaning, as in unhappy (not happy), undo (reverse doing), and unsafe (not safe).'
WHERE subject = 'reading' AND level = 9 AND type = 'true-false'
  AND prompt = 'The prefix ''un-'' is a Latin root that reverses the meaning of a word.';

-- ''.split(',') returns [''] not [], so the blanket claim is false. Scope it
-- to the no-argument form, which is what the explanation actually describes.
UPDATE public.questions
SET prompt = 'An empty string split with no delimiter argument returns an empty list.',
    explanation = '''''.split() returns [] because there are no words to split; note that ''''.split('','') instead returns [''''].'
WHERE subject = 'coding' AND level = 8 AND type = 'true-false'
  AND prompt = 'An empty string split by any delimiter returns an empty list.';

-- ── Broken multi-blank fill-in ─────────────────────────────────────────────

-- "means able to be ___ or ___ to be" is garbled: two blanks, a one-word
-- answer, and no single string can satisfy both blanks. Reword to the clean
-- single-blank pattern its sibling items already use (e.g. "questionable" =>
-- "questioned"), which is unambiguous and gradeable.
UPDATE public.questions
SET prompt = 'The word ''lovable'' means able to be ___.',
    answer = 'loved',
    explanation = 'The suffix ''-able'' means ''able to be'', so lovable means able to be loved.'
WHERE subject = 'reading' AND level = 4 AND type = 'fill-in'
  AND prompt = 'The suffix ''-able'' means able to be ___ or ___ to be.';

-- ── Broken code in a multiple-choice prompt ────────────────────────────────

-- As written the nested loop prints six stars on separate lines, matching none
-- of the options. The intended answer '* ** ***' corresponds to a single loop
-- printing '*' * i, so correct the code to match the answer.
UPDATE public.questions
SET prompt = 'What does this code output?
for i in range(1, 4):
    print(''*'' * i)'
WHERE subject = 'coding' AND level = 8 AND type = 'multiple-choice'
  AND prompt = 'What does this code output?
for i in range(1, 4):
    for j in range(i):
        print(''*'')';
