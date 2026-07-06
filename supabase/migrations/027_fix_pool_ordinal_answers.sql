-- Some bulk-generated fill-in answers wrap the ordinal in extra words
-- ("third quadrant", "third-person narrative"). normalizeAnswer() only
-- collapses a bare ordinal token, so a student answering "third"/"3rd"
-- normalizes to "3" and never matches the stored "3 quadrant" / "3-person
-- narrative" — a correct answer gets marked wrong. Trim these to the bare
-- ordinal concept the question is actually testing.

UPDATE public.questions
SET answer = 'third'
WHERE subject = 'math' AND level = 8 AND type = 'fill-in'
  AND prompt = 'Where on the coordinate plane is the point (-2, -3) located?'
  AND answer = 'third quadrant';

UPDATE public.questions
SET answer = 'third-person'
WHERE subject = 'reading' AND level = 7 AND type = 'fill-in'
  AND prompt = 'A __________ is a story told from the perspective of a character using ''he,'' ''she,'' or ''they.'''
  AND answer = 'third-person narrative';
