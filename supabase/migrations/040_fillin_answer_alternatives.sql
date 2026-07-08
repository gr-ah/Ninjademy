-- Add answer_alternatives to multi-blank fill-in questions so reasonable
-- phrasings of a correct answer are accepted. These items render as a single
-- text box (question-card.tsx) but embed 2+ blanks, so the grader
-- (answer/route.ts) only accepted one exact phrasing. Same fix pattern as
-- migration 033, which missed these because their answers lack the word "or".
-- Rows matched by (subject, level, type, prompt) as in migrations 027/028.

UPDATE public.questions
SET answer_alternatives = ARRAY['3 tens 4 ones', '3 and 4', '3, 4', '3 4']
WHERE subject = 'math' AND level = 2 AND type = 'fill-in'
  AND prompt = 'The number 34 has ___ tens and ___ ones.';

UPDATE public.questions
SET answer_alternatives = ARRAY['5 tens 2 ones', '5 and 2', '5, 2', '5 2']
WHERE subject = 'math' AND level = 2 AND type = 'fill-in'
  AND prompt = 'The number 52 has ___ tens and ___ ones.';

UPDATE public.questions
SET answer_alternatives = ARRAY['4 tens 5 ones', '4 and 5', '4, 5', '4 5']
WHERE subject = 'math' AND level = 2 AND type = 'fill-in'
  AND prompt = 'How many tens and ones are in the number 45? ___ tens and ___ ones';

UPDATE public.questions
SET answer_alternatives = ARRAY['5 tens 6 ones', '5 and 6', '5, 6', '5 6']
WHERE subject = 'math' AND level = 2 AND type = 'fill-in'
  AND prompt = 'The number 56 is made of ___ tens and ___ ones.';

UPDATE public.questions
SET answer_alternatives = ARRAY['5 tens 8 ones', '5 and 8', '5, 8', '5 8']
WHERE subject = 'math' AND level = 3 AND type = 'fill-in'
  AND prompt = 'Break apart 58 into tens and ones: ___ tens and ___ ones.';

UPDATE public.questions
SET answer_alternatives = ARRAY['345', '3 45']
WHERE subject = 'math' AND level = 3 AND type = 'fill-in'
  AND prompt = 'It is currently 3:15. In 30 minutes, it will be __________:__________.';

UPDATE public.questions
SET answer_alternatives = ARRAY['700', '7 00']
WHERE subject = 'math' AND level = 3 AND type = 'fill-in'
  AND prompt = 'A clock shows 6:55. In 5 minutes, it will show __________:__________.';

UPDATE public.questions
SET answer_alternatives = ARRAY['1/3 2/3 3/3', '1/3,2/3,3/3']
WHERE subject = 'math' AND level = 5 AND type = 'fill-in'
  AND prompt = 'Order from least to greatest: 2/3, 1/3, 3/3. Answer: ___, ___, ___';

UPDATE public.questions
SET answer_alternatives = ARRAY['10, 10', '10 10']
WHERE subject = 'math' AND level = 5 AND type = 'fill-in'
  AND prompt = 'If 4/5 = 8/___, the missing denominator is ___';

UPDATE public.questions
SET answer_alternatives = ARRAY['9, 7', '9 7', '9 remainder 7', '9 r 7']
WHERE subject = 'math' AND level = 6 AND type = 'fill-in'
  AND prompt = 'When 97 is divided by 10, the quotient is ___ and the remainder is ___.';

UPDATE public.questions
SET answer_alternatives = ARRAY['cause, effect', 'cause effect']
WHERE subject = 'reading' AND level = 5 AND type = 'fill-in'
  AND prompt = 'When one thing makes another thing happen, that is called _______ and _______.';

UPDATE public.questions
SET answer_alternatives = ARRAY['dramatic-irony']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'When the reader understands something that a character does not know, this creates an effect called __________ __________ .';

UPDATE public.questions
SET answer_alternatives = ARRAY['the central idea', 'central-idea']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'The main point or primary topic of an informational text is called the __________ __________ .';

UPDATE public.questions
SET answer_alternatives = ARRAY['the word choice', 'word-choice']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'When an author describes a character as ''sly'' rather than ''clever,'' the author is making a specific __________ __________ that changes how readers perceive the character.';

UPDATE public.questions
SET answer_alternatives = ARRAY['evidence, examples', 'evidence examples', 'examples and evidence', 'examples, evidence']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'Supporting details in informational text provide __________ and __________ for the central idea.';

UPDATE public.questions
SET answer_alternatives = ARRAY['the word choice', 'word-choice']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'When an author uses specific adjectives like ''crisp'' and ''golden'' to describe autumn leaves, the author is demonstrating careful __________ __________ to create vivid imagery.';

UPDATE public.questions
SET answer_alternatives = ARRAY['the central idea', 'central-idea']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'An article explains that exercise improves physical health, mental health, and mood. This article''s __________ __________ is that regular exercise benefits people in multiple ways.';

UPDATE public.questions
SET answer_alternatives = ARRAY['the supporting details', 'supporting-details', 'supporting detail']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'When a text uses specific facts, statistics, and examples to support its main point, these are called __________ __________ .';

UPDATE public.questions
SET answer_alternatives = ARRAY['the central idea', 'central-idea']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'When you identify the most important topic of an informational text and the main point the author is making about it, you are identifying the __________ __________ .';

UPDATE public.questions
SET answer_alternatives = ARRAY['the word choice', 'word-choice']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'An author''s careful selection of specific words to convey tone, mood, and meaning is referred to as evaluating the author''s __________ __________ and its effects.';

UPDATE public.questions
SET answer_alternatives = ARRAY['the supporting details', 'supporting-details', 'supporting detail']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'When an author includes facts, examples, and explanations that prove the main idea of an informational text, these are called __________ __________ .';

UPDATE public.questions
SET answer_alternatives = ARRAY['the supporting details', 'supporting-details', 'supporting detail']
WHERE subject = 'reading' AND level = 8 AND type = 'fill-in'
  AND prompt = 'The specific facts, examples, and information that directly support and prove the central idea of a text are called __________ __________ .';

UPDATE public.questions
SET answer_alternatives = ARRAY['their their', 'their and their']
WHERE subject = 'writing' AND level = 5 AND type = 'fill-in'
  AND prompt = 'Complete: The students put _____ books in _____ backpacks.';

UPDATE public.questions
SET answer_alternatives = ARRAY['1, 2', '1 2', '1 and 2', '2, 1', '2 1', '2 and 1']
WHERE subject = 'writing' AND level = 5 AND type = 'fill-in'
  AND prompt = 'Fill in the blank: I have _____ apples and you have _____, so we have three total.';

UPDATE public.questions
SET answer_alternatives = ARRAY['what yours', 'what and yours']
WHERE subject = 'writing' AND level = 5 AND type = 'fill-in'
  AND prompt = 'Complete: _____ books are you reading? Mine is a mystery, and _____ is an adventure story.';

UPDATE public.questions
SET answer_alternatives = ARRAY['to to', 'to and to']
WHERE subject = 'writing' AND level = 5 AND type = 'fill-in'
  AND prompt = 'I want _____ study harder _____ improve my grades.';

UPDATE public.questions
SET answer_alternatives = ARRAY['reasons and evidence', 'reasons evidence', 'evidence and reasons', 'evidence, reasons', 'evidence reasons']
WHERE subject = 'writing' AND level = 11 AND type = 'fill-in'
  AND prompt = 'In an opinion piece, writers use _____ and _____ to support their main claim.';

UPDATE public.questions
SET answer_alternatives = ARRAY['step, step', 'step step']
WHERE subject = 'coding' AND level = 4 AND type = 'fill-in'
  AND prompt = 'When tracing code, you follow each line _______ by _______ to find the output.';

UPDATE public.questions
SET answer_alternatives = ARRAY['input, output', 'input output', 'output and input', 'output, input']
WHERE subject = 'coding' AND level = 4 AND type = 'fill-in'
  AND prompt = 'A simple function might be called an ''add two numbers'' function because it has a clear _______ and _______.';

UPDATE public.questions
SET answer_alternatives = ARRAY['value, value', 'value value', 'item', 'num', 'element', 'x']
WHERE subject = 'coding' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Complete the loop to iterate over a list:
data = [5, 10, 15]
for ___ in data:
    print(___)';

UPDATE public.questions
SET answer_alternatives = ARRAY['char, char', 'char char', 'letter', 'character', 'c', 'ch']
WHERE subject = 'coding' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Complete the code to print each character in ''hello'':
for ___ in ''hello'':
    print(___)';

UPDATE public.questions
SET answer_alternatives = ARRAY['3 15 3', '3,15,3', '3, 13, 3', '3, 14, 3', '3 13 3', '3 14 3']
WHERE subject = 'coding' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Write the range that produces 3, 6, 9, 12:
for i in range(___, ___, ___):
    print(i)';

UPDATE public.questions
SET answer_alternatives = ARRAY['argument and return', 'argument return', 'argument, return value', 'argument returned']
WHERE subject = 'coding' AND level = 7 AND type = 'fill-in'
  AND prompt = 'In the statement ''let result = myFunction(5);'', the value 5 is called an ___ and ''result'' receives the ___ value.';

UPDATE public.questions
SET answer_alternatives = ARRAY['parameter and return value', 'parameter return value', 'parameter, return', 'argument, return value']
WHERE subject = 'coding' AND level = 7 AND type = 'fill-in'
  AND prompt = 'The ___ of a function is the input data it receives, while the ___ is the data it sends back.';

UPDATE public.questions
SET answer_alternatives = ARRAY['parameter and argument', 'parameter argument', 'parameters, arguments']
WHERE subject = 'coding' AND level = 7 AND type = 'fill-in'
  AND prompt = 'When tracing a function call with specific argument values, you substitute each ___ with its corresponding ___ value.';

UPDATE public.questions
SET answer_alternatives = ARRAY['0 4', '0 and 4', '0 through 4', '0-4', '0 to 4']
WHERE subject = 'coding' AND level = 8 AND type = 'fill-in'
  AND prompt = 'In list indexing, if a list has 5 elements, the valid indices are ________ through ________.';
