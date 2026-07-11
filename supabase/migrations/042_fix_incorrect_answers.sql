-- Fix confirmed-incorrect answers, mismatched multiple-choice options, and
-- broken prompts found during an exhaustive correctness review of every
-- question in the bank (all 9,789 rows, not a spot-check).
--
-- Two bug classes:
--  1. Wrong `answer` where the question's own explanation (or a sibling
--     question testing the same fact) already proves the correct value —
--     several of these trace back to leaked chain-of-thought in
--     `explanation` ("Wait, that's not right... let me recalculate...")
--     where the self-correction never made it into the `answer` column.
--  2. Multiple-choice items with two options that are both defensibly
--     correct (e.g. 1/2 and 2/4 for 1/4+1/4; simple vs. complete subject/
--     predicate, where the bank itself was inconsistent about which
--     convention it tests) — fixed by swapping the redundant distractor.
--
-- Rows matched by (subject, level, type, prompt, answer) as in migrations
-- 027/028/039/040/041, since ids are assigned at insert time.


UPDATE public.questions
SET answer = 'true',
    explanation = '7 + 5 = 12, which is 10 or more, so you must regroup (carry a ten) when adding 37 + 15.'
WHERE subject = 'math' AND level = 3 AND type = 'true-false'
  AND prompt = 'When adding 37 + 15, you need to regroup.'
  AND answer = 'false';

UPDATE public.questions
SET answer = 'false',
    explanation = 'Perimeter = 2(length + width). Doubling only the length does not double the whole sum unless the width is also doubled — e.g. a 4x2 rectangle (perimeter 12) becomes 8x2 (perimeter 20), not 24.'
WHERE subject = 'math' AND level = 4 AND type = 'true-false'
  AND prompt = 'True or false: Doubling the length of a rectangle doubles its perimeter'
  AND answer = 'true';

UPDATE public.questions
SET answer = '16 + 6.28',
    explanation = 'Square area = 4² = 16. The semicircle has radius 2, so its area is half of πr²: 0.5 × 3.14 × 2² = 6.28. Total = 16 + 6.28.'
WHERE subject = 'math' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'A composite figure consists of a square (side 4) with a semicircle on one side. What is the total area? Use π ≈ 3.14.'
  AND answer = '16 + 12.56';

UPDATE public.questions
SET answer = '27 square units',
    explanation = 'Trapezoid area = 0.5 × (4 + 6) × 3 = 15. Rectangle area = 6 × 2 = 12. Total = 15 + 12 = 27 square units.'
WHERE subject = 'math' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'A composite figure is made of a trapezoid and a rectangle. The trapezoid has bases 4 and 6, and height 3. The rectangle has dimensions 6 × 2. What is the total area?'
  AND answer = '30 square units';

UPDATE public.questions
SET answer = 'Median = 5 and mean = 5.8',
    explanation = 'Mean = (4+4+5+6+10)/5 = 29/5 = 5.8. The middle value (median) of the ordered data is 5.'
WHERE subject = 'math' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'Which statement about the mean, median, and mode is true for the data: 4, 4, 5, 6, 10?'
  AND answer = 'Mean = 6 and mode = 4';

UPDATE public.questions
SET answer = '40 square units',
    explanation = 'Rectangle area = 10 × 3 = 30. Triangle area = 0.5 × 10 × 2 = 10. Total = 30 + 10 = 40 square units.'
WHERE subject = 'math' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'A composite figure is a rectangle (10 × 3) with a triangle (base 10, height 2) on top. Total area?'
  AND answer = '35 square units';

UPDATE public.questions
SET answer = '33',
    explanation = 'Rectangle area = 6 × 4 = 24. Triangle area = 0.5 × 6 × 3 = 9. Total = 24 + 9 = 33.'
WHERE subject = 'math' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'A composite figure consists of a rectangle (6 × 4) and a triangle with base 6 and height 3. What is the total area?'
  AND answer = '39';

UPDATE public.questions
SET answer = 'true',
    explanation = '''Clock'' starts with the ''cl'' blend, two consonants blended together at the start of the word.'
WHERE subject = 'reading' AND level = 3 AND type = 'true-false'
  AND prompt = 'The word ''clock'' starts with a consonant blend.'
  AND answer = 'false';

UPDATE public.questions
SET answer = 'str',
    explanation = 'The word ''string'' begins with the three-letter blend ''str''.'
WHERE subject = 'reading' AND level = 3 AND type = 'fill-in'
  AND prompt = 'The consonant blend in ''string'' at the beginning is ''_____''.'
  AND answer = 'st';

UPDATE public.questions
SET answer = 'false',
    explanation = 'Nonfiction covers real people and events, but also real places, objects, and processes — like a book about how plants grow or a field guide to birds.'
WHERE subject = 'reading' AND level = 5 AND type = 'true-false'
  AND prompt = 'Nonfiction books only contain information about real people and real events.'
  AND answer = 'true';

UPDATE public.questions
SET answer = 'false',
    explanation = 'Stories with talking or thinking animals are usually fiction, but nonfiction can also feature real animals as its subject, like a true story about a real sled dog.'
WHERE subject = 'reading' AND level = 5 AND type = 'true-false'
  AND prompt = 'All stories with animals as characters are fiction.'
  AND answer = 'true';

UPDATE public.questions
SET answer = 'false',
    explanation = 'Comparing a book to your own personal experiences is a text-to-self connection. A text-to-world connection links a book to events or situations in the wider world beyond your own life.'
WHERE subject = 'reading' AND level = 7 AND type = 'true-false'
  AND prompt = 'A text-to-world connection is when you compare your own experiences to events in a book.'
  AND answer = 'true';

UPDATE public.questions
SET answer = 'text-to-self',
    explanation = 'Relating a story to something you have personally experienced is a text-to-self connection.'
WHERE subject = 'reading' AND level = 7 AND type = 'fill-in'
  AND prompt = 'A reader makes a _____ connection when they relate a character''s problem to a problem they have experienced in the real world.'
  AND answer = 'text-to-world';

UPDATE public.questions
SET answer = 'false',
    explanation = 'Most plants need water and sunlight, but not all need soil — air plants and water plants can grow without any soil at all.'
WHERE subject = 'science' AND level = 1 AND type = 'true-false'
  AND prompt = 'All plants need soil, water, and sunlight to grow.'
  AND answer = 'true';

UPDATE public.questions
SET answer = 'false',
    explanation = 'Your nose is mainly for smelling, but smell also helps you taste — that is why food seems to lose its flavor when your nose is blocked up.'
WHERE subject = 'science' AND level = 1 AND type = 'true-false'
  AND prompt = 'Your nose only helps you smell, not taste.'
  AND answer = 'true';

UPDATE public.questions
SET answer = 'Fox',
    explanation = 'The rabbit eats grass (a producer), making the rabbit the primary consumer. The fox eats the rabbit, making the fox the secondary consumer.'
WHERE subject = 'science' AND level = 4 AND type = 'multiple-choice'
  AND prompt = 'Which animal is a secondary consumer in the food chain: grass → rabbit → fox?'
  AND answer = 'Rabbit';

UPDATE public.questions
SET answer = 'false',
    explanation = 'In a parallel circuit, each bulb is connected directly across the full source voltage, so each bulb gets the same voltage and shines with the same brightness no matter how many other bulbs are connected in parallel.'
WHERE subject = 'science' AND level = 6 AND type = 'true-false'
  AND prompt = 'In a parallel circuit with three identical light bulbs, the brightness of each bulb is less than it would be if only one bulb were connected.'
  AND answer = 'true';

UPDATE public.questions
SET answer = 'false',
    explanation = 'A larger push usually causes greater acceleration, but not always — if the object is held in place by friction (like pushing hard on a heavy crate that does not budge), a bigger push can still produce zero acceleration.'
WHERE subject = 'science' AND level = 7 AND type = 'true-false'
  AND prompt = 'A larger push on an object will always result in greater acceleration.'
  AND answer = 'true';

UPDATE public.questions
SET prompt = 'Which nitrogenous base is found in DNA but NOT in RNA?',
    options = ARRAY['Adenine', 'Thymine', 'Cytosine', 'Guanine'],
    answer = 'Thymine',
    explanation = 'DNA contains thymine, while RNA uses uracil in its place. Adenine, cytosine, and guanine are found in both DNA and RNA.'
WHERE subject = 'science' AND level = 11 AND type = 'multiple-choice'
  AND prompt = 'Which nitrogenous bases are found in DNA but NOT in RNA?'
  AND answer = 'Thymine and cytosine';

UPDATE public.questions
SET answer = 'true',
    explanation = 'Natural selection acts on individual organisms — some survive and reproduce more successfully than others based on their traits. Evolution, the change in allele frequencies over generations, happens at the population level as a result.'
WHERE subject = 'science' AND level = 11 AND type = 'true-false'
  AND prompt = 'Natural selection acts on individuals within a population.'
  AND answer = 'false';

UPDATE public.questions
SET answer = 'cat',
    explanation = '''Cat'' is a common high-frequency word for a furry animal.'
WHERE subject = 'writing' AND level = 1 AND type = 'fill-in'
  AND prompt = 'Spell the high-frequency word meaning an animal with fur: ____'
  AND answer = 'the';

UPDATE public.questions
SET answer = 'the',
    explanation = '''The'' is an article, a word that comes before a noun.'
WHERE subject = 'writing' AND level = 1 AND type = 'fill-in'
  AND prompt = 'Spell the word that goes before a noun: ____'
  AND answer = 'is';

UPDATE public.questions
SET answer = 'sleep',
    explanation = '''Sleep'' means to rest with your eyes closed.'
WHERE subject = 'writing' AND level = 1 AND type = 'fill-in'
  AND prompt = 'Spell the verb that means to rest or lie down and close your eyes.'
  AND answer = 'is';

UPDATE public.questions
SET answer = 'you',
    explanation = '''You'' is the subject pronoun needed here. ''You''re'' means ''you are,'' which would make the sentence read ''and you are want some too'' — that doesn''t work.'
WHERE subject = 'writing' AND level = 5 AND type = 'fill-in'
  AND prompt = 'Complete the sentence: ''I like pizza, and _____ want some too.'''
  AND answer = 'you''re';

UPDATE public.questions
SET answer = 'will do',
    explanation = 'The sentence is in future tense (''will go''), so the second verb should also be future tense: ''will do'', not ''do''.'
WHERE subject = 'writing' AND level = 7 AND type = 'fill-in'
  AND prompt = 'Supply the word that fixes this verb tense error: ''Tomorrow I will go to school and I _____ my homework.'''
  AND answer = 'do';

UPDATE public.questions
SET prompt = 'What is wrong with this pseudocode?
function add(a, b) {
  sum = a + b
print sum',
    explanation = 'The function body opens with a brace ({) but is never closed with a matching brace (}).'
WHERE subject = 'coding' AND level = 4 AND type = 'multiple-choice'
  AND prompt = 'What is wrong with this pseudocode?
function add(a, b) {
  sum = a + b
print sum
}'
  AND answer = 'Missing closing brace';

UPDATE public.questions
SET answer = '1',
    explanation = 'The % operator returns the remainder after division. 25 ÷ 6 = 4 remainder 1, so 25 % 6 = 1.'
WHERE subject = 'coding' AND level = 5 AND type = 'multiple-choice'
  AND prompt = 'Predict the output:
print(25 % 6)'
  AND answer = '4';

UPDATE public.questions
SET answer = 'impure',
    explanation = 'A function that depends on values from outside its own definition (like a global variable) is called impure. A pure function depends only on its inputs.'
WHERE subject = 'coding' AND level = 7 AND type = 'fill-in'
  AND prompt = 'A ___ function is one that uses values from outside its definition to compute its result.'
  AND answer = 'pure';

UPDATE public.questions
SET answer = '[2, 5, 1, 8, 9]',
    explanation = 'A full first pass compares every adjacent pair: (5,2)→swap→[2,5,8,1,9]; (5,8)→no swap; (8,1)→swap→[2,5,1,8,9]; (8,9)→no swap. Result: [2, 5, 1, 8, 9].'
WHERE subject = 'coding' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'When tracing bubble sort through [5, 2, 8, 1, 9], what is the array after the first pass?'
  AND answer = '[2, 5, 8, 1, 9]';

UPDATE public.questions
SET answer = '1 comparison',
    explanation = 'The middle element (index 2) is 5, which matches the target immediately — only 1 comparison is needed.'
WHERE subject = 'coding' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'Trace binary search for the value 5 in the sorted array [1, 3, 5, 7, 9]. How many comparisons are needed?'
  AND answer = '2 comparisons';

UPDATE public.questions
SET answer = '[1, 2, 3]',
    explanation = 'A full first pass compares every adjacent pair: (3,1)→swap→[1,3,2]; (3,2)→swap→[1,2,3]. Result after the complete first pass: [1, 2, 3].'
WHERE subject = 'coding' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'Trace bubble sort on [3, 1, 2]. After the first pass, what is the array state?'
  AND answer = '[1, 3, 2]';

UPDATE public.questions
SET answer = '[1, 3, 2, 4]',
    explanation = 'A full first pass compares every adjacent pair: (3,1)→swap→[1,3,4,2]; (3,4)→no swap; (4,2)→swap→[1,3,2,4]. Result: [1, 3, 2, 4].'
WHERE subject = 'coding' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'Trace through bubble sort on the array [3, 1, 4, 2]. After the first pass, what is the array?'
  AND answer = '[3, 1, 2, 4]';

UPDATE public.questions
SET answer = 'size',
    explanation = 'A size (or count/length) operation returns how many elements are in a structure. Peek returns a single element (like the top or front) without removing it — a different operation.'
WHERE subject = 'coding' AND level = 11 AND type = 'fill-in'
  AND prompt = 'A method that returns the current number of elements without modifying the structure is called a _______ operation.'
  AND answer = 'peek';

UPDATE public.questions
SET options = ARRAY['1/8', '1/2', '1/4', '3/4'],
    explanation = 'When denominators are the same, add the numerators: 1/4 + 1/4 = 2/4 = 1/2.'
WHERE subject = 'math' AND level = 7 AND type = 'multiple-choice'
  AND prompt = 'Which equals 1/4 + 1/4?'
  AND answer = '1/2';

UPDATE public.questions
SET options = ARRAY['1/4', '2/5', '2/4', '1/5'],
    explanation = '0.4 = 4/10, which simplifies to 2/5.'
WHERE subject = 'math' AND level = 7 AND type = 'multiple-choice'
  AND prompt = 'What fraction equals 0.4?'
  AND answer = '2/5';

UPDATE public.questions
SET options = ARRAY['cat', 'dog', 'sun', 'bag'],
    explanation = '''Cat'' ends with the /t/ sound. ''Dog'' ends in /g/, ''sun'' ends in /n/, and ''bag'' ends in /g/.'
WHERE subject = 'reading' AND level = 2 AND type = 'multiple-choice'
  AND prompt = 'Which word has the ending sound ''t''?'
  AND answer = 'cat';

UPDATE public.questions
SET options = ARRAY['relucky', 'prelucky', 'unlucky', 'dislucky'],
    explanation = '''Unlucky'' uses the prefix ''un-'' to mean ''not lucky.'' ''Relucky,'' ''prelucky,'' and ''dislucky'' are not real words.'
WHERE subject = 'reading' AND level = 4 AND type = 'multiple-choice'
  AND prompt = 'Which word means ''not lucky''?'
  AND answer = 'unlucky';

UPDATE public.questions
SET options = ARRAY['Tom', 'the ball', 'kicked the ball', 'Tom kicked the ball'],
    explanation = 'The predicate tells what the subject does. ''Kicked the ball'' is the complete predicate — the whole sentence includes the subject ''Tom'' too, so it isn''t the answer.'
WHERE subject = 'writing' AND level = 2 AND type = 'multiple-choice'
  AND prompt = 'What is the predicate in ''Tom kicked the ball''?'
  AND answer = 'kicked the ball';

UPDATE public.questions
SET options = ARRAY['Dogs', 'Dogs bark at strangers', 'bark at strangers', 'strangers'],
    explanation = 'The predicate tells what the dogs do: ''bark at strangers.'' The full sentence ''Dogs bark at strangers'' includes the subject too, so it isn''t the answer.'
WHERE subject = 'writing' AND level = 2 AND type = 'multiple-choice'
  AND prompt = 'In the sentence ''Dogs bark at strangers,'' what is the predicate?'
  AND answer = 'bark at strangers';

UPDATE public.questions
SET options = ARRAY['grows quickly', 'The tall tree', 'grows', 'tall'],
    explanation = 'The subject is who or what the sentence is about: ''The tall tree.'''
WHERE subject = 'writing' AND level = 2 AND type = 'multiple-choice'
  AND prompt = 'What is the subject in the sentence ''The tall tree grows quickly''?'
  AND answer = 'The tall tree';

UPDATE public.questions
SET options = ARRAY['sleeps', 'The', 'a cat', 'The cat'],
    answer = 'The cat',
    explanation = 'The subject is the complete noun phrase the sentence is about: ''The cat.'''
WHERE subject = 'writing' AND level = 2 AND type = 'multiple-choice'
  AND prompt = 'In the sentence ''The cat sleeps,'' what is the subject?'
  AND answer = 'cat';

UPDATE public.questions
SET options = ARRAY['barks', 'a dog', 'The dog', 'loudly'],
    explanation = 'The subject is ''The dog'' — that''s who the sentence is about.'
WHERE subject = 'writing' AND level = 2 AND type = 'multiple-choice'
  AND prompt = 'What is the subject in ''The dog barks loudly''?'
  AND answer = 'The dog';

UPDATE public.questions
SET options = ARRAY['The student forgot their pencil.', 'The dogs wagged it''s tail.', 'Sarah and Maria lost his book.', 'The children ate his vegetables and were happy.'],
    explanation = 'Though ''the student'' is grammatically singular, ''their'' is accepted modern usage for a person of unspecified gender. ''The children...his...'' mismatches a plural antecedent with a singular pronoun.'
WHERE subject = 'writing' AND level = 5 AND type = 'multiple-choice'
  AND prompt = 'Which sentence has correct pronoun-antecedent agreement?'
  AND answer = 'The student forgot their pencil.';

UPDATE public.questions
SET options = ARRAY['Marcus played soccer, and his sister played volleyball.', 'Marcus played soccer and his sister played volleyball.', 'Marcus played soccer, and his sister played volleyball too.', 'All of the above are correct.'],
    explanation = 'All three sentences correctly join two independent clauses with the coordinating conjunction "and" — the comma before "and" is optional in short compound sentences.'
WHERE subject = 'writing' AND level = 6 AND type = 'multiple-choice'
  AND prompt = 'Which sentence correctly uses the conjunction ''and''?'
  AND answer = 'All of the above are correct.';

UPDATE public.questions
SET options = ARRAY['The store sells: milk, bread, and eggs.', 'I need: a pencil to write.', 'She likes: reading books.', 'The recipe requires four ingredients: flour, sugar, eggs, and butter.'],
    answer = 'The recipe requires four ingredients: flour, sugar, eggs, and butter.',
    explanation = 'A colon should follow a complete independent clause. "The recipe requires four ingredients" is a complete thought, so the colon correctly introduces the list. The other options put a colon directly after a verb, splitting it from its object.'
WHERE subject = 'writing' AND level = 9 AND type = 'multiple-choice'
  AND prompt = 'Which sentence demonstrates the correct use of a colon?'
  AND answer = 'The recipe requires: flour, sugar, eggs, and butter.';
