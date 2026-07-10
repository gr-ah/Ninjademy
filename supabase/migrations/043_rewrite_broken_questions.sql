-- Rewrite the 12 questions found to be unanswerable/broken during the
-- exhaustive correctness review — no option or answer was actually correct
-- as originally written (mismatched counts, a remainder/multiple that
-- doesn't exist among the given constraints, an unanswerable rhyme clue, a
-- literary device not offered as an option, a self-contradictory science
-- clue, and four grammar MC items where every option was either wrong or
-- the "correct" one wasn't actually an error). Each is rewritten so exactly
-- one answer is correct, keeping the original pedagogical target wherever
-- possible rather than swapping to an unrelated fact.
--
-- Rows matched by (subject, level, type, prompt, answer) as in migrations
-- 027/028/039/040/041/042, since ids are assigned at insert time.


UPDATE public.questions
SET prompt = 'Which group is equal in size? 🍕🍕🍕 or 🍕🍕🍕',
    explanation = 'Both groups have 3 pizzas, so they are equal in size.'
WHERE subject = 'math' AND level = 1 AND type = 'multiple-choice'
  AND prompt = 'Which group is equal in size? 🍕🍕🍕🍕 or 🍕🍕🍕'
  AND answer = 'They are the same';

UPDATE public.questions
SET prompt = 'Divide 307 by 6. What is the remainder?',
    explanation = '6 × 51 = 306, and 307 − 306 = 1, so the remainder is 1.'
WHERE subject = 'math' AND level = 6 AND type = 'multiple-choice'
  AND prompt = 'Divide 305 by 6. What is the remainder?'
  AND answer = '1';

UPDATE public.questions
SET prompt = 'What remainder do you get when dividing 344 by 9?',
    explanation = '9 × 38 = 342, and 344 − 342 = 2, so the remainder is 2.'
WHERE subject = 'math' AND level = 6 AND type = 'multiple-choice'
  AND prompt = 'What remainder do you get when dividing 347 by 9?'
  AND answer = '2';

UPDATE public.questions
SET prompt = 'Name a number between 30 and 40 that is a multiple of both 5 and 7.',
    explanation = '35 is a multiple of 5 (5 × 7) and a multiple of 7 (7 × 5), and it falls between 30 and 40.'
WHERE subject = 'math' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Name a number between 40 and 50 that is a multiple of both 5 and 7.'
  AND answer = '35';

UPDATE public.questions
SET prompt = 'A word that rhymes with ''big'' and is something you can wear on your head is ___.',
    explanation = 'A wig is a covering of hair worn on the head, and it rhymes with ''big''.'
WHERE subject = 'reading' AND level = 2 AND type = 'fill-in'
  AND prompt = 'A word that rhymes with ''big'' and describes something tall is ___.'
  AND answer = 'wig';

UPDATE public.questions
SET options = ARRAY['Alliteration', 'Metaphor', 'Irony', 'Pun'],
    answer = 'Metaphor',
    explanation = 'Calling the crowd ''a sea of humanity'' compares people to a sea without using ''like'' or ''as'' — that makes it a metaphor, not a simile.'
WHERE subject = 'reading' AND level = 10 AND type = 'multiple-choice'
  AND prompt = 'Read: ''Thousands of people gathered, creating a sea of humanity.'' What literary device is being used?'
  AND answer = 'Simile';

UPDATE public.questions
SET prompt = 'The ________ is the layer of the atmosphere where most satellites orbit and the temperature increases with altitude.',
    explanation = 'The thermosphere is the layer where most satellites orbit. Despite being far from the ground, its temperature increases with altitude because it absorbs high-energy solar radiation.'
WHERE subject = 'science' AND level = 10 AND type = 'fill-in'
  AND prompt = 'The ________ is the layer of the atmosphere where most satellites orbit and the temperature decreases with altitude.'
  AND answer = 'thermosphere';

UPDATE public.questions
SET options = ARRAY['Dogs are loyal pets. They wag their tails. They love to play fetch. They bark when happy.', 'Bikes are fun to ride. Cars are fast. You can go on trails. Racing is exciting.', 'Flowers are beautiful. They come in many colors. Bees visit flowers. Pizza is delicious.', 'Reading is fun. Books have stories. You can learn new things. Chairs are brown.'],
    answer = 'Dogs are loyal pets. They wag their tails. They love to play fetch. They bark when happy.',
    explanation = 'Every sentence in this paragraph is about dogs. The other paragraphs each drift off topic (pizza, chairs) or mix several different subjects together.'
WHERE subject = 'writing' AND level = 4 AND type = 'multiple-choice'
  AND prompt = 'Which paragraph stays completely on topic?'
  AND answer = 'Dogs are loyal pets. They wag their tails. I like ice cream. They bark when happy.';

UPDATE public.questions
SET prompt = 'Read this paragraph: ''The ocean is home to many creatures. Whales are the largest animals in the ocean. My favorite color is blue. Dolphins are known for their intelligence.'' Which sentence is off-topic: first, second, third, or fourth?',
    answer = 'third',
    explanation = 'The third sentence, ''My favorite color is blue,'' does not relate to ocean animals like the rest of the paragraph.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'This paragraph strays from its topic by discussing something unrelated. The _____ sentence is off-topic.'
  AND answer = 'example';

UPDATE public.questions
SET options = ARRAY['The girls forgot her homework.', 'The students completed their work quietly.', 'Sarah brought her book to class.', 'The class did their best on the test.'],
    answer = 'The girls forgot her homework.',
    explanation = '''Girls'' is plural, but ''her'' is a singular pronoun — they don''t agree. It should be ''their homework.'''
WHERE subject = 'writing' AND level = 5 AND type = 'multiple-choice'
  AND prompt = 'Which sentence has an error in pronoun-antecedent agreement?'
  AND answer = 'The teacher gave his students a quiz.';

UPDATE public.questions
SET options = ARRAY['Because it was raining.', 'When the movie ends, we will go home.', 'Although she was tired, she kept working.', 'If we practice, we become better dancers.'],
    answer = 'Because it was raining.',
    explanation = '''Because it was raining'' is a sentence fragment — a dependent clause needs to be attached to an independent clause, as in ''Because it was raining, we stayed inside.'''
WHERE subject = 'writing' AND level = 7 AND type = 'multiple-choice'
  AND prompt = 'Which sentence incorrectly uses a subordinating conjunction?'
  AND answer = 'If we practice, we become better dancers.';

UPDATE public.questions
SET options = ARRAY['She was surprised and amazed by the gift.', 'The hot, burning fire warmed the cold, freezing room.', 'The car raced down the road.', 'He felt happy and joyful about winning the game.'],
    answer = 'The car raced down the road.',
    explanation = 'This sentence states each idea only once. The other options repeat the same idea with two similar words (surprised/amazed, hot/burning, happy/joyful).'
WHERE subject = 'writing' AND level = 8 AND type = 'multiple-choice'
  AND prompt = 'Which sentence avoids redundancy?'
  AND answer = 'The fast, speedy car raced quickly down the road.';
