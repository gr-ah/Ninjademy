-- The "Identify the run-on sentence" question (writing L6) claimed to present
-- a "group" of sentences but only ever included one, and its answer
-- ("The second sentence") referenced a sentence that was never in the prompt.
-- Sibling questions in this pool (e.g. "Identify and rewrite this comma
-- splice: '...'", "Identify the run-on sentence and choose how to fix it: '...'")
-- all quote-and-identify the single given sentence directly — align this one
-- with that convention instead of a nonexistent ordinal reference.

UPDATE public.questions
SET prompt = 'Identify the run-on sentence: ''The students worked hard on their project it was due on Friday.''',
    answer = 'The students worked hard on their project it was due on Friday.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Identify the run-on sentence in this group: ''The students worked hard on their project it was due on Friday.'''
  AND answer = 'The second sentence';
