-- Convert fragile fill-in questions to multiple-choice.
-- These required exact-string-match retyping of a full rewritten sentence
-- (comma fixes, run-on/comma-splice fixes, tense/voice conversions, parallel
-- structure, factor lists, Python .split() output, Big-O ordering). Many
-- have more than one grammatically valid phrasing (e.g. fixing a comma
-- splice with "and" vs. "so" vs. "but"), so a student typing a correct-but-
-- different answer was marked wrong. Multiple-choice removes the exact-match
-- fragility; distractors model the specific mistake each question tests
-- (unfixed original, comma splice, wrong conjunction, wrong tense, reversed
-- active/passive subject, etc).
-- Rows matched by (subject, level, type='fill-in', prompt, answer) as in
-- migrations 027/028/039/040, since ids are assigned at insert time.


UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['I need to buy milk, eggs, bread, and cheese.', 'I need to buy milk, eggs, bread and cheese.', 'I need to buy milk eggs, bread and cheese.', 'I need to buy milk eggs bread and cheese.'],
    answer = 'I need to buy milk, eggs, bread, and cheese.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'Fix the list by adding commas: ''I need to buy milk eggs bread and cheese.'''
  AND answer = 'I need to buy milk, eggs, bread, and cheese.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['My favorite holidays are Christmas, Easter, Halloween, and Thanksgiving.', 'My favorite holidays are Christmas, Easter, Halloween and Thanksgiving.', 'My favorite holidays are Christmas Easter, Halloween, and Thanksgiving.', 'My favorite holidays are Christmas Easter Halloween and Thanksgiving.'],
    answer = 'My favorite holidays are Christmas, Easter, Halloween, and Thanksgiving.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'Add commas to this sentence: ''My favorite holidays are Christmas Easter Halloween and Thanksgiving.'''
  AND answer = 'My favorite holidays are Christmas, Easter, Halloween, and Thanksgiving.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The colors of the rainbow are red, orange, yellow, green, blue, indigo, and violet.', 'The colors of the rainbow are red, orange, yellow, green, blue, indigo and violet.', 'The colors of the rainbow are red orange, yellow, green, blue, indigo, and violet.', 'The colors of the rainbow are red orange yellow green blue indigo and violet.'],
    answer = 'The colors of the rainbow are red, orange, yellow, green, blue, indigo, and violet.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'Fix this list by adding commas: ''The colors of the rainbow are red orange yellow green blue indigo and violet.'''
  AND answer = 'The colors of the rainbow are red, orange, yellow, green, blue, indigo, and violet.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['I need a pencil, a ruler, scissors, and an eraser.', 'I need a pencil, a ruler, scissors and an eraser.', 'I need a pencil a ruler, scissors, and an eraser.', 'I need a pencil a ruler scissors and an eraser.'],
    answer = 'I need a pencil, a ruler, scissors, and an eraser.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'Add commas to separate the items: ''I need a pencil a ruler scissors and an eraser.'''
  AND answer = 'I need a pencil, a ruler, scissors, and an eraser.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['For my birthday I want books, games, puzzles, and art supplies.', 'For my birthday I want books, games, puzzles and art supplies.', 'For my birthday I want books games, puzzles, and art supplies.', 'For my birthday I want books games puzzles and art supplies.'],
    answer = 'For my birthday I want books, games, puzzles, and art supplies.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'Add the missing commas: ''For my birthday I want books games puzzles and art supplies.'''
  AND answer = 'For my birthday I want books, games, puzzles, and art supplies.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['I like to read, watch movies, and play games.', 'I like to read, watch movies and play games.', 'I like to, read watch movies, and play games.', 'I like to read watch movies and play games.'],
    answer = 'I like to read, watch movies, and play games.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'Fix the comma placement: ''I like to read, watch movies and play games.'''
  AND answer = 'I like to read, watch movies, and play games.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['We celebrate Independence Day in July.', 'We celebrate independence day in July.', 'we celebrate Independence Day in July.', 'We celebrate Independence day in july.'],
    answer = 'We celebrate Independence Day in July.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'Rewrite with correct capitalization: we celebrate independence day in july.'
  AND answer = 'We celebrate Independence Day in July.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['Easter is celebrated in spring.', 'easter is celebrated in Spring.', 'Easter Is Celebrated In Spring.', 'easter is celebrated in spring.'],
    answer = 'Easter is celebrated in spring.'
WHERE subject = 'writing' AND level = 4 AND type = 'fill-in'
  AND prompt = 'Write this with correct capitalization: ''easter is celebrated in spring.'''
  AND answer = 'Easter is celebrated in spring.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The dog ran fast, and it chased the ball.', 'The dog ran fast, it chased the ball.', 'The dog ran fast and it chased the ball.', 'The dog ran fast, but it chased the ball.'],
    answer = 'The dog ran fast, and it chased the ball.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Rewrite this run-on sentence as a compound sentence: ''The dog ran fast it chased the ball.'''
  AND answer = 'The dog ran fast, and it chased the ball.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['Maya painted the fence, and it looked beautiful.', 'Maya painted the fence, it looked beautiful.', 'Maya painted the fence, or it looked beautiful.', 'Maya painted the fence and it looked beautiful.'],
    answer = 'Maya painted the fence, and it looked beautiful.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Fix this comma splice by adding a coordinating conjunction: ''Maya painted the fence, it looked beautiful.'''
  AND answer = 'Maya painted the fence, and it looked beautiful.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The cat stretched, and it wanted to play.', 'The cat stretched, it wanted to play.', 'The cat stretched it wanted to play.', 'The cat stretched, or it wanted to play.'],
    answer = 'The cat stretched, and it wanted to play.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Rewrite this comma splice correctly: ''The cat stretched, it wanted to play.'''
  AND answer = 'The cat stretched, and it wanted to play.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The bird flew across the sky, and it landed in a tree.', 'The bird flew across the sky it landed in a tree.', 'The bird flew across the sky, it landed in a tree.', 'The bird flew across the sky, but it landed in a tree.'],
    answer = 'The bird flew across the sky, and it landed in a tree.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Fix this run-on sentence: ''The bird flew across the sky it landed in a tree.'''
  AND answer = 'The bird flew across the sky, and it landed in a tree.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The students finished their work, so they went to lunch.', 'The students finished their work, they went to lunch.', 'The students finished their work, but they went to lunch.', 'The students finished their work they went to lunch.'],
    answer = 'The students finished their work, so they went to lunch.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Identify and rewrite this comma splice: ''The students finished their work, they went to lunch.'''
  AND answer = 'The students finished their work, so they went to lunch.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['two independent clauses joined by a coordinating conjunction', 'one independent clause and one dependent clause', 'two dependent clauses joined by a comma', 'a single independent clause with a compound subject'],
    answer = 'two independent clauses joined by a coordinating conjunction'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'What structure does a compound sentence have?'
  AND answer = 'two independent clauses joined by a coordinating conjunction';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['I want to go to the park, and I need to ask my mom first.', 'I want to go to the park I need to ask my mom first.', 'I want to go to the park, I need to ask my mom first.', 'I want to go to the park, but I need to ask my mom first.'],
    answer = 'I want to go to the park, and I need to ask my mom first.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Rewrite this run-on sentence correctly: I want to go to the park I need to ask my mom first.'
  AND answer = 'I want to go to the park, and I need to ask my mom first.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The music was loud, so everyone danced.', 'The music was loud, everyone danced.', 'The music was loud, or everyone danced.', 'The music was loud everyone danced.'],
    answer = 'The music was loud, so everyone danced.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Rewrite to fix the comma splice: ''The music was loud, everyone danced.'''
  AND answer = 'The music was loud, so everyone danced.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['I finished my homework, and I played video games.', 'I finished my homework I played video games.', 'I finished my homework, I played video games.', 'I finished my homework, but I played video games.'],
    answer = 'I finished my homework, and I played video games.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Correct this run-on: ''I finished my homework I played video games.'''
  AND answer = 'I finished my homework, and I played video games.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The sun set behind the mountains, and the sky turned purple.', 'The sun set behind the mountains, the sky turned purple.', 'The sun set behind the mountains the sky turned purple.', 'The sun set behind the mountains, or the sky turned purple.'],
    answer = 'The sun set behind the mountains, and the sky turned purple.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Fix this comma splice: ''The sun set behind the mountains, the sky turned purple.'''
  AND answer = 'The sun set behind the mountains, and the sky turned purple.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['I want to learn the guitar, but I don''t have time to practice.', 'I want to learn the guitar I don''t have time to practice.', 'I want to learn the guitar, I don''t have time to practice.', 'I want to learn the guitar, and I don''t have time to practice.'],
    answer = 'I want to learn the guitar, but I don''t have time to practice.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Identify the run-on sentence and choose how to fix it correctly: ''I want to learn the guitar I don''t have time to practice.'''
  AND answer = 'I want to learn the guitar, but I don''t have time to practice.';

UPDATE public.questions
SET type = 'multiple-choice',
    prompt = 'Which of these is a run-on sentence?',
    options = ARRAY['The students worked hard on their project it was due on Friday.', 'The students worked hard on their project. It was due on Friday.', 'The students worked hard on their project, and it was due on Friday.', 'Working hard on their project, the students finished before Friday.'],
    answer = 'The students worked hard on their project it was due on Friday.',
    explanation = 'This joins two independent clauses (''The students worked hard on their project'' and ''it was due on Friday'') with no punctuation or conjunction between them, making it a run-on.'
WHERE subject = 'writing' AND level = 6 AND type = 'fill-in'
  AND prompt = 'Identify the run-on sentence: ''The students worked hard on their project it was due on Friday.'''
  AND answer = 'The students worked hard on their project it was due on Friday.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['Yesterday I went to the store and bought milk.', 'Yesterday I am going to the store and I bought milk.', 'Yesterday I went to the store and buy milk.', 'Yesterday I am going to the store and I buy milk.'],
    answer = 'Yesterday I went to the store and bought milk.'
WHERE subject = 'writing' AND level = 7 AND type = 'fill-in'
  AND prompt = 'Rewrite with correct verb tense: ''Yesterday I am going to the store and I buy milk.'' Use past tense only.'
  AND answer = 'Yesterday I went to the store and bought milk.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['Last month I went to the beach and I swam in the ocean.', 'Last month I go to the beach and I swam in the ocean.', 'Last month I went to the beach and I swim in the ocean.', 'Last month I go to the beach and I swim in the ocean.'],
    answer = 'Last month I went to the beach and I swam in the ocean.'
WHERE subject = 'writing' AND level = 7 AND type = 'fill-in'
  AND prompt = 'Fix the verb tense: ''Last month I go to the beach and I swim in the ocean.'' Write the corrected sentence.'
  AND answer = 'Last month I went to the beach and I swam in the ocean.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The students took the test and they studied for the quiz.', 'The students took the test and they are studying for the quiz.', 'The students take the test and they studied for the quiz.', 'The students took the test and they study for the quiz.'],
    answer = 'The students took the test and they studied for the quiz.'
WHERE subject = 'writing' AND level = 7 AND type = 'fill-in'
  AND prompt = 'Correct the verb tense: ''The students took the test and they are studying for the quiz.'' Use consistent past tense.'
  AND answer = 'The students took the test and they studied for the quiz.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The video game is fun; however, it is very challenging.', 'The video game is fun, however, it is very challenging.', 'The video game is fun however it is very challenging.', 'The video game is fun; however it is very challenging.'],
    answer = 'The video game is fun; however, it is very challenging.'
WHERE subject = 'writing' AND level = 7 AND type = 'fill-in'
  AND prompt = 'Use ''however'' to connect these contrasting ideas: ''The video game is fun'' and ''It is very challenging.'''
  AND answer = 'The video game is fun; however, it is very challenging.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The storm was approaching; everyone went inside.', 'The storm was approaching, everyone went inside.', 'The storm was approaching; Everyone went inside.', 'The storm was approaching. Everyone went inside.'],
    answer = 'The storm was approaching; everyone went inside.'
WHERE subject = 'writing' AND level = 9 AND type = 'fill-in'
  AND prompt = 'Rewrite using a semicolon: ''The storm was approaching. Everyone went inside.'''
  AND answer = 'The storm was approaching; everyone went inside.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The committee had one goal: to improve the school.', 'The committee had one goal; to improve the school.', 'The committee had one goal, to improve the school.', 'The committee had one goal to improve the school.'],
    answer = 'The committee had one goal: to improve the school.'
WHERE subject = 'writing' AND level = 9 AND type = 'fill-in'
  AND prompt = 'Identify and fix the punctuation error: ''The committee had one goal; to improve the school.'''
  AND answer = 'The committee had one goal: to improve the school.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['She enjoys reading books, playing games, and watching movies.', 'She enjoys reading books, playing games, and to watch movies.', 'She enjoys to read books, playing games, and watching movies.', 'She enjoys reading books, to play games, and watching movies.'],
    answer = 'She enjoys reading books, playing games, and watching movies.'
WHERE subject = 'writing' AND level = 8 AND type = 'fill-in'
  AND prompt = 'Rewrite this sentence with parallel structure: ''She enjoys reading books, playing games, and to watch movies.'' Fix it here: _____'
  AND answer = 'She enjoys reading books, playing games, and watching movies.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The recipe calls for chopped onions, minced garlic, and diced tomatoes.', 'The recipe calls for chopped onions, minced garlic, and to dice tomatoes.', 'The recipe calls for onions to chop, minced garlic, and diced tomatoes.', 'The recipe calls for chopped onions, garlic to mince, and diced tomatoes.'],
    answer = 'The recipe calls for chopped onions, minced garlic, and diced tomatoes.'
WHERE subject = 'writing' AND level = 8 AND type = 'fill-in'
  AND prompt = 'Fix the parallel structure: ''The recipe calls for chopped onions, minced garlic, and to dice tomatoes.'' Corrected: _____'
  AND answer = 'The recipe calls for chopped onions, minced garlic, and diced tomatoes.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The book is interesting, educational, and thought-provoking.', 'The book is interesting, educational, and makes you think.', 'The book interests you, is educational, and thought-provoking.', 'The book is interesting, education, and thought-provoking.'],
    answer = 'The book is interesting, educational, and thought-provoking.'
WHERE subject = 'writing' AND level = 8 AND type = 'fill-in'
  AND prompt = 'Rewrite for parallel structure: ''The book is interesting, educational, and makes you think.'' Corrected: _____'
  AND answer = 'The book is interesting, educational, and thought-provoking.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['When the alarm went off, everyone evacuated the building.', 'The alarm went off, everyone evacuated the building.', 'The alarm went off and everyone evacuated the building.', 'When the alarm went off everyone evacuated the building.'],
    answer = 'When the alarm went off, everyone evacuated the building.'
WHERE subject = 'writing' AND level = 8 AND type = 'fill-in'
  AND prompt = 'Combine these sentences using a dependent clause: ''The alarm went off. Everyone evacuated the building.'' Combined: _____'
  AND answer = 'When the alarm went off, everyone evacuated the building.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['He successfully completed the difficult task.', 'He was able to successfully complete the difficult task.', 'He was able to complete the difficult task.', 'He successfully was able to complete the difficult task.'],
    answer = 'He successfully completed the difficult task.'
WHERE subject = 'writing' AND level = 8 AND type = 'fill-in'
  AND prompt = 'Rewrite to eliminate wordiness: ''He was able to successfully complete the difficult task.'' Rewritten: _____'
  AND answer = 'He successfully completed the difficult task.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The lesson was explained by the teacher.', 'The lesson explained the teacher.', 'The teacher was explained the lesson.', 'The lesson is explained by the teacher.'],
    answer = 'The lesson was explained by the teacher.'
WHERE subject = 'writing' AND level = 9 AND type = 'fill-in'
  AND prompt = 'Convert to passive voice: ''The teacher explained the lesson.'''
  AND answer = 'The lesson was explained by the teacher.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['Thousands of students read the novel.', 'The novel read thousands of students.', 'Thousands of students were read the novel.', 'Thousands of students reads the novel.'],
    answer = 'Thousands of students read the novel.'
WHERE subject = 'writing' AND level = 9 AND type = 'fill-in'
  AND prompt = 'Convert this passive voice sentence to active voice: ''The novel was read by thousands of students.'''
  AND answer = 'Thousands of students read the novel.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The design team completed the project.', 'The project completed the design team.', 'The design team was completed the project.', 'The design team completes the project.'],
    answer = 'The design team completed the project.'
WHERE subject = 'writing' AND level = 9 AND type = 'fill-in'
  AND prompt = 'Convert to active voice: ''The project was completed by the design team.'''
  AND answer = 'The design team completed the project.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The principal delivered the speech at the assembly.', 'The speech delivered the principal at the assembly.', 'The principal was delivered the speech at the assembly.', 'The principal delivers the speech at the assembly.'],
    answer = 'The principal delivered the speech at the assembly.'
WHERE subject = 'writing' AND level = 9 AND type = 'fill-in'
  AND prompt = 'Rewrite in active voice: ''The speech was delivered by the principal at the assembly.'''
  AND answer = 'The principal delivered the speech at the assembly.';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['The mayor opened the new museum yesterday', 'The new museum opened the mayor yesterday', 'The mayor was opened the new museum yesterday', 'The mayor opens the new museum yesterday'],
    answer = 'The mayor opened the new museum yesterday'
WHERE subject = 'writing' AND level = 9 AND type = 'fill-in'
  AND prompt = 'Convert to active voice: ''The new museum was opened by the mayor yesterday.'' Active: ''_____'''
  AND answer = 'The mayor opened the new museum yesterday';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['An excellent meal was prepared by the chef', 'An excellent meal prepared the chef', 'The chef was prepared an excellent meal', 'An excellent meal is prepared by the chef'],
    answer = 'An excellent meal was prepared by the chef'
WHERE subject = 'writing' AND level = 9 AND type = 'fill-in'
  AND prompt = 'Convert to passive voice: ''The chef prepared an excellent meal.'' Passive: ''_____'''
  AND answer = 'An excellent meal was prepared by the chef';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['1, 2, 3, 4, 6, 12', '1, 2, 3, 4, 6, 8, 12', '1, 2, 4, 6, 12', '1, 3, 4, 6, 12'],
    answer = '1, 2, 3, 4, 6, 12'
WHERE subject = 'math' AND level = 6 AND type = 'fill-in'
  AND prompt = 'List all the factors of 12.'
  AND answer = '1, 2, 3, 4, 6, 12';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['1, 2, 3, 4, 6, 12', '1, 2, 3, 4, 6, 8, 12', '1, 2, 4, 6, 12', '1, 3, 4, 6, 12'],
    answer = '1, 2, 3, 4, 6, 12'
WHERE subject = 'math' AND level = 6 AND type = 'fill-in'
  AND prompt = 'List all the factors of 12: ___'
  AND answer = '1, 2, 3, 4, 6, 12';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['1, 2, 4, 5, 10, 20', '1, 2, 4, 5, 8, 10, 20', '1, 2, 5, 10, 20', '1, 4, 5, 10, 20'],
    answer = '1, 2, 4, 5, 10, 20'
WHERE subject = 'math' AND level = 6 AND type = 'fill-in'
  AND prompt = 'List all factors of 20.'
  AND answer = '1, 2, 4, 5, 10, 20';

UPDATE public.questions
SET type = 'multiple-choice',
    prompt = 'What is the result of ''hello world''.split()?',
    options = ARRAY['[''hello'', ''world'']', '[''hello world'']', '(''hello'', ''world'')', '[hello, world]'],
    answer = '[''hello'', ''world'']'
WHERE subject = 'coding' AND level = 8 AND type = 'fill-in'
  AND prompt = 'What is the result of ''hello world''.split()?
Answer as a list format.'
  AND answer = '[''hello'', ''world'']';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['[''apple'', ''pie'']', '[''apple pie'']', '(''apple'', ''pie'')', '[apple, pie]'],
    answer = '[''apple'', ''pie'']'
WHERE subject = 'coding' AND level = 8 AND type = 'fill-in'
  AND prompt = 'What does ''apple pie''.split('' '') return?'
  AND answer = '[''apple'', ''pie'']';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['[''hello'', ''world'']', '[''hello world'']', '(''hello'', ''world'')', '[hello, world]'],
    answer = '[''hello'', ''world'']'
WHERE subject = 'coding' AND level = 8 AND type = 'fill-in'
  AND prompt = 'What does ''hello world''.split() return?'
  AND answer = '[''hello'', ''world'']';

UPDATE public.questions
SET type = 'multiple-choice',
    options = ARRAY['O(log n), O(n), O(n log n), O(n²)', 'O(n²), O(n log n), O(n), O(log n)', 'O(n), O(log n), O(n log n), O(n²)', 'O(log n), O(n log n), O(n), O(n²)'],
    answer = 'O(log n), O(n), O(n log n), O(n²)'
WHERE subject = 'coding' AND level = 10 AND type = 'fill-in'
  AND prompt = 'Arrange the following time complexities from fastest to slowest: O(n²), O(n), O(log n), O(n log n). The order is _______.'
  AND answer = 'O(log n), O(n), O(n log n), O(n²)';

-- Correct two factually-wrong true/false claims found while auditing
-- absolute-worded ("always"/"must"/"only") true/false questions.


UPDATE public.questions
SET answer = 'false',
    explanation = 'Informal writing often uses contractions, but it does not have to — a piece of writing can be informal in tone without using any contractions at all.'
WHERE subject = 'writing' AND level = 10 AND type = 'true-false'
  AND prompt = 'Informal writing always uses contractions like ''don''t,'' ''can''t,'' and ''won''t.'''
  AND answer = 'true';

UPDATE public.questions
SET answer = 'false',
    explanation = 'A pattern follows a rule, but the rule does not have to repeat the same items — a growing pattern like 2, 4, 6, 8 changes the numbers each step while still following a clear rule.'
WHERE subject = 'coding' AND level = 1 AND type = 'true-false'
  AND prompt = 'A pattern must always use the same items or numbers.'
  AND answer = 'true';
