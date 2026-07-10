-- Two low-risk wording fixes flagged as judgment calls during the exhaustive
-- correctness review, confirmed with the user before touching (the other
-- four judgment calls from that review were left as-is — each is a
-- defensible simplification at its target grade level, not a real error).
--
-- Neither fix changes the stored answer.
--
-- Rows matched by (subject, level, type, prompt, answer) as in migrations
-- 027/028/039/040/041/042/043, since ids are assigned at insert time.

-- The parenthetical "(false cause)" wrongly names a different fallacy
-- (false cause = mistaking correlation/sequence for causation) inside a
-- question that is actually testing false dilemma. The answer is correct
-- for false dilemma; only the label in the prompt was wrong.
UPDATE public.questions
SET prompt = 'Which statement represents a false dilemma fallacy?'
WHERE subject = 'reading' AND level = 11 AND type = 'multiple-choice'
  AND prompt = 'Which statement represents a false dilemma (false cause) fallacy?'
  AND answer = 'Either you study hard or you will fail; there is no middle ground';

-- The explanation claimed 'I' is "the only letter that is also a complete
-- word," which is false ('a' is also a single-letter word). The answer
-- (true, 'I' is a sight word) was already correct.
UPDATE public.questions
SET explanation = '''I'' is a sight word — a word recognized instantly by sight rather than sounded out.'
WHERE subject = 'reading' AND level = 1 AND type = 'true-false'
  AND prompt = 'True or false: The letter ''I'' is a sight word.'
  AND answer = 'true';
