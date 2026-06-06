-- Math, Reading, Science, Writing questions — levels 1–9
-- Only types supported by the game session UI: multiple-choice, true-false, fill-in

-- ============================================================
-- MATH
-- ============================================================

INSERT INTO public.questions (subject, level, type, prompt, options, answer, explanation) VALUES

-- Level 1: Counting and basic addition
('math', 1, 'multiple-choice',
  'What is 3 + 4?',
  ARRAY['5', '6', '7', '8'],
  '7',
  'Counting on from 3: four more gives 4, 5, 6, 7.'
),
('math', 1, 'true-false',
  '5 + 5 = 10',
  NULL, 'true',
  'Five plus five is ten — a key doubles fact.'
),
('math', 1, 'fill-in',
  'What number comes after 9?',
  NULL, '10',
  'After 9 comes 10. This is when we move to a new tens place.'
),
('math', 1, 'multiple-choice',
  'Which number is greater: 7 or 4?',
  ARRAY['4', '7', 'They are equal', 'Neither'],
  '7',
  '7 is further along the number line than 4, so it is greater.'
),
('math', 1, 'true-false',
  '3 is greater than 5.',
  NULL, 'false',
  '3 is less than 5. On a number line, 3 comes before 5.'
),

-- Level 2: Subtraction and multiplication
('math', 2, 'multiple-choice',
  'What is 10 − 4?',
  ARRAY['5', '6', '7', '8'],
  '6',
  'Starting at 10 and counting back 4 gives 6.'
),
('math', 2, 'true-false',
  '4 × 2 = 8',
  NULL, 'true',
  'Four groups of two equals eight.'
),
('math', 2, 'fill-in',
  'What is 3 × 3?',
  NULL, '9',
  'Three groups of three equals nine — a key multiplication fact.'
),
('math', 2, 'multiple-choice',
  'What is 15 − 8?',
  ARRAY['5', '6', '7', '8'],
  '7',
  '15 take away 8 leaves 7. You can check: 8 + 7 = 15.'
),
('math', 2, 'true-false',
  '6 × 3 = 18',
  NULL, 'true',
  'Six times three: 6, 12, 18. Three groups of 6 make 18.'
),

-- Level 3: Division and number patterns
('math', 3, 'multiple-choice',
  'What is 12 ÷ 4?',
  ARRAY['2', '3', '4', '6'],
  '3',
  'How many groups of 4 fit into 12? Three groups: 4 + 4 + 4 = 12.'
),
('math', 3, 'true-false',
  '20 ÷ 4 = 5',
  NULL, 'true',
  'Twenty split into four equal groups gives five in each group.'
),
('math', 3, 'fill-in',
  'What comes next in the pattern? 2, 4, 6, 8, ___',
  NULL, '10',
  'Each number increases by 2. After 8 comes 10.'
),
('math', 3, 'multiple-choice',
  'Which number is even?',
  ARRAY['7', '11', '14', '19'],
  '14',
  'Even numbers end in 0, 2, 4, 6, or 8. Only 14 ends in 4.'
),
('math', 3, 'multiple-choice',
  'What is 5 × 6?',
  ARRAY['25', '30', '35', '24'],
  '30',
  'Five times six: count by fives six times — 5, 10, 15, 20, 25, 30.'
),

-- Level 4: Fractions
('math', 4, 'multiple-choice',
  'If 1 out of 4 equal parts is shaded, what fraction is shaded?',
  ARRAY['1/2', '1/3', '1/4', '2/4'],
  '1/4',
  'One shaded part out of four equal total parts is written as 1/4.'
),
('math', 4, 'true-false',
  '1/2 is greater than 1/4.',
  NULL, 'true',
  'Splitting something into 2 parts gives bigger pieces than splitting into 4 parts.'
),
('math', 4, 'fill-in',
  'What is half of 20?',
  NULL, '10',
  'Half means divided by 2. 20 ÷ 2 = 10.'
),
('math', 4, 'multiple-choice',
  'Which fraction is equivalent to 1/2?',
  ARRAY['2/6', '3/6', '3/4', '2/5'],
  '3/6',
  '3/6 simplifies to 1/2 because both the numerator and denominator can be divided by 3.'
),
('math', 4, 'true-false',
  '3/4 is less than 1/2.',
  NULL, 'false',
  '3/4 = 0.75 and 1/2 = 0.5. Three-quarters is greater than one-half.'
),

-- Level 5: Decimals and percentages
('math', 5, 'multiple-choice',
  'What is 0.5 as a fraction?',
  ARRAY['1/4', '1/3', '1/2', '2/3'],
  '1/2',
  '0.5 = 5/10, which simplifies to 1/2.'
),
('math', 5, 'true-false',
  '0.75 = 75%',
  NULL, 'true',
  'To convert a decimal to a percent, multiply by 100. 0.75 × 100 = 75%.'
),
('math', 5, 'fill-in',
  'What is 10% of 50?',
  NULL, '5',
  '10% means one-tenth. 50 ÷ 10 = 5.'
),
('math', 5, 'multiple-choice',
  'Which decimal is the largest?',
  ARRAY['0.3', '0.03', '0.31', '0.13'],
  '0.31',
  'Compare tenths first: 0.31 and 0.3 both have 3 tenths, but 0.31 has an extra hundredth, making it largest.'
),
('math', 5, 'true-false',
  '1.5 > 1.05',
  NULL, 'true',
  '1.5 = 1.50. Comparing: 1.50 has 5 tenths while 1.05 has only 0 tenths.'
),

-- Level 6: Geometry and measurement
('math', 6, 'multiple-choice',
  'What is the perimeter of a square with side length 5?',
  ARRAY['15', '20', '25', '10'],
  '20',
  'A square has 4 equal sides. Perimeter = 4 × 5 = 20.'
),
('math', 6, 'true-false',
  'A triangle has 4 sides.',
  NULL, 'false',
  'A triangle has 3 sides. A quadrilateral has 4 sides.'
),
('math', 6, 'fill-in',
  'What is the area of a rectangle with length 6 and width 3?',
  NULL, '18',
  'Area of a rectangle = length × width = 6 × 3 = 18 square units.'
),
('math', 6, 'multiple-choice',
  'How many degrees are in a right angle?',
  ARRAY['45', '90', '180', '360'],
  '90',
  'A right angle is exactly 90 degrees and is shown with a small square in the corner.'
),
('math', 6, 'true-false',
  'A circle has no corners or sides.',
  NULL, 'true',
  'A circle is a curved shape with no straight sides and no corners (vertices).'
),

-- Level 7: Introduction to algebra
('math', 7, 'multiple-choice',
  'If x + 5 = 12, what is x?',
  ARRAY['5', '6', '7', '8'],
  '7',
  'Subtract 5 from both sides: x = 12 − 5 = 7.'
),
('math', 7, 'true-false',
  'If 3x = 15, then x = 5.',
  NULL, 'true',
  'Divide both sides by 3: x = 15 ÷ 3 = 5.'
),
('math', 7, 'fill-in',
  'Solve for x: 2x = 14. What is x?',
  NULL, '7',
  'Divide both sides by 2: x = 14 ÷ 2 = 7.'
),
('math', 7, 'multiple-choice',
  'What is the value of 4y when y = 3?',
  ARRAY['7', '10', '12', '14'],
  '12',
  '4y means 4 times y. 4 × 3 = 12.'
),
('math', 7, 'true-false',
  'x² means x multiplied by itself.',
  NULL, 'true',
  'The exponent 2 means the base is used as a factor twice: x² = x × x.'
),

-- Level 8: Ratios and percentages
('math', 8, 'multiple-choice',
  'In a class of 30, the ratio of boys to girls is 2:3. How many girls are there?',
  ARRAY['10', '12', '15', '18'],
  '18',
  'Total parts = 2 + 3 = 5. Each part = 30 ÷ 5 = 6. Girls = 3 × 6 = 18.'
),
('math', 8, 'true-false',
  'A ratio of 2:4 is equivalent to 1:2.',
  NULL, 'true',
  'Dividing both parts of 2:4 by 2 gives 1:2.'
),
('math', 8, 'fill-in',
  'What is 25% of 80?',
  NULL, '20',
  '25% = 1/4. 80 ÷ 4 = 20.'
),
('math', 8, 'multiple-choice',
  'A shirt costs $40 and is 20% off. What is the discount amount?',
  ARRAY['$4', '$6', '$8', '$12'],
  '$8',
  '20% of $40 = 0.20 × 40 = $8 off.'
),
('math', 8, 'true-false',
  '50% of 60 equals 30.',
  NULL, 'true',
  '50% is one half. Half of 60 is 30.'
),

-- Level 9: Algebra and coordinate geometry
('math', 9, 'multiple-choice',
  'What is the slope of a line passing through (0, 0) and (3, 6)?',
  ARRAY['1', '2', '3', '6'],
  '2',
  'Slope = rise ÷ run = (6 − 0) ÷ (3 − 0) = 6 ÷ 3 = 2.'
),
('math', 9, 'true-false',
  'The equation y = 2x + 1 has a slope of 2.',
  NULL, 'true',
  'In y = mx + b, m is the slope. Here m = 2.'
),
('math', 9, 'fill-in',
  'What is 5 squared (5²)?',
  NULL, '25',
  '5² = 5 × 5 = 25.'
),
('math', 9, 'multiple-choice',
  'Which of the following is a prime number?',
  ARRAY['4', '6', '9', '11'],
  '11',
  'A prime number has exactly two factors: 1 and itself. 11 is only divisible by 1 and 11.'
),
('math', 9, 'true-false',
  'The square root of 144 is 12.',
  NULL, 'true',
  '12 × 12 = 144, so √144 = 12.'
),

-- ============================================================
-- READING
-- ============================================================

-- Level 1: Basic vocabulary and parts of speech
('reading', 1, 'multiple-choice',
  'Which word is a noun?',
  ARRAY['run', 'happy', 'dog', 'quickly'],
  'dog',
  'A noun names a person, place, or thing. "Dog" is a thing.'
),
('reading', 1, 'true-false',
  'A verb describes an action.',
  NULL, 'true',
  'Verbs are action words — run, jump, eat, sleep are all verbs.'
),
('reading', 1, 'fill-in',
  'The opposite of "hot" is _____.',
  NULL, 'cold',
  'Antonyms are words with opposite meanings. The antonym of hot is cold.'
),
('reading', 1, 'multiple-choice',
  'Which sentence uses correct capitalization?',
  ARRAY['the cat sat.', 'The cat sat.', 'the Cat sat.', 'The Cat Sat.'],
  'The cat sat.',
  'Only the first word of a sentence and proper nouns are capitalized. "cat" is not a proper noun.'
),
('reading', 1, 'true-false',
  'Fiction stories are true.',
  NULL, 'false',
  'Fiction is made-up or imaginary. Non-fiction tells about real events and facts.'
),

-- Level 2: Sentence basics and comprehension
('reading', 2, 'multiple-choice',
  'What is the main purpose of a title?',
  ARRAY['To end the story', 'To tell the reader what the text is about', 'To describe a character', 'To list the events'],
  'To tell the reader what the text is about',
  'A title gives the reader a preview of the main topic or idea of the text.'
),
('reading', 2, 'true-false',
  'A paragraph is a group of sentences about one main idea.',
  NULL, 'true',
  'All sentences in a paragraph should relate to and support one central idea.'
),
('reading', 2, 'fill-in',
  'The person who writes a book is called the _____.',
  NULL, 'author',
  'An author is someone who writes books, articles, or other written works.'
),
('reading', 2, 'multiple-choice',
  'A word that means the same as another word is called a _____.',
  ARRAY['antonym', 'synonym', 'homophone', 'prefix'],
  'synonym',
  'Synonyms are words with the same or similar meanings, like "happy" and "joyful".'
),
('reading', 2, 'true-false',
  '"Joyful" and "happy" are synonyms.',
  NULL, 'true',
  'Synonyms are words that mean the same thing. Both joyful and happy describe positive feelings.'
),

-- Level 3: Vocabulary in context
('reading', 3, 'multiple-choice',
  'In "The ravenous wolf hungrily ate the rabbit," what does "ravenous" most likely mean?',
  ARRAY['Lazy', 'Very hungry', 'Friendly', 'Sleepy'],
  'Very hungry',
  'The word "hungrily" nearby is a context clue. Ravenous means extremely hungry.'
),
('reading', 3, 'true-false',
  'Context clues are hints in the text that help you understand unknown words.',
  NULL, 'true',
  'Authors often give clues — nearby words, examples, or definitions — to help readers understand difficult words.'
),
('reading', 3, 'fill-in',
  'A word that means the OPPOSITE of another word is called an _____.',
  NULL, 'antonym',
  'Antonyms are words with opposite meanings, like hot/cold or fast/slow.'
),
('reading', 3, 'multiple-choice',
  'Which word is an antonym for "ancient"?',
  ARRAY['Old', 'Historic', 'Modern', 'Aged'],
  'Modern',
  'Ancient means very old. Modern means new or current — the opposite.'
),
('reading', 3, 'true-false',
  'A prefix is added to the end of a word to change its meaning.',
  NULL, 'false',
  'A prefix is added to the BEGINNING of a word. A suffix is added to the end.'
),

-- Level 4: Main idea and supporting details
('reading', 4, 'multiple-choice',
  'The main idea of a passage is best described as:',
  ARRAY['A small detail', 'The central point the author is making', 'The first sentence', 'A supporting fact'],
  'The central point the author is making',
  'The main idea is the most important point. All other details in the text support it.'
),
('reading', 4, 'true-false',
  'Supporting details help explain or prove the main idea.',
  NULL, 'true',
  'Details like facts, examples, and descriptions back up and develop the main idea.'
),
('reading', 4, 'fill-in',
  'A sentence that states the main idea of a paragraph is called a _____ sentence.',
  NULL, 'topic',
  'The topic sentence introduces the main idea, usually at the start of a paragraph.'
),
('reading', 4, 'multiple-choice',
  'Which is a supporting detail, not a main idea?',
  ARRAY['Dogs make great pets', 'Labradors are friendly with children', 'Animals help humans', 'Pets improve mental health'],
  'Labradors are friendly with children',
  'This is too specific to be a main idea. It supports the broader point that dogs make great pets.'
),
('reading', 4, 'true-false',
  'Every paragraph in an essay should support the main topic.',
  NULL, 'true',
  'All paragraphs in a well-organized essay should connect back to the central topic or thesis.'
),

-- Level 5: Cause and effect, inference
('reading', 5, 'multiple-choice',
  '"Because it rained, the game was cancelled." What is the CAUSE?',
  ARRAY['The game was cancelled', 'The players were sad', 'It rained', 'The field was wet'],
  'It rained',
  'A cause is the reason something happens. The rain caused the game to be cancelled.'
),
('reading', 5, 'true-false',
  'An inference is a conclusion drawn from evidence, not stated directly in the text.',
  NULL, 'true',
  'Readers infer by combining clues in the text with what they already know.'
),
('reading', 5, 'fill-in',
  'When one event makes another event happen, this is called cause and _____.',
  NULL, 'effect',
  'The cause is the reason; the effect is the result that follows from it.'
),
('reading', 5, 'multiple-choice',
  'A character packs an umbrella and raincoat before going outside. You can infer that:',
  ARRAY['She likes fashion', 'It might rain', 'She is going on vacation', 'It is sunny'],
  'It might rain',
  'The clues — umbrella and raincoat — suggest she expects rain, even though it is not stated directly.'
),
('reading', 5, 'true-false',
  '"Therefore" and "as a result" are signal words for cause and effect.',
  NULL, 'true',
  'These words signal that what follows is the effect or result of something mentioned earlier.'
),

-- Level 6: Text structure
('reading', 6, 'multiple-choice',
  'Which text structure describes events in the order they happened?',
  ARRAY['Compare/contrast', 'Problem/solution', 'Chronological/sequence', 'Cause/effect'],
  'Chronological/sequence',
  'Chronological order presents events from first to last, following the order of time.'
),
('reading', 6, 'true-false',
  'Signal words like "first", "next", and "finally" indicate sequence text structure.',
  NULL, 'true',
  'These transition words show the order of steps or events in time.'
),
('reading', 6, 'fill-in',
  'A text that examines similarities and differences between two topics uses _____ structure.',
  NULL, 'compare and contrast',
  'Compare and contrast texts examine how two subjects are alike and different.'
),
('reading', 6, 'multiple-choice',
  'An article explains why students struggle and what schools can do about it. What structure is this?',
  ARRAY['Sequence', 'Description', 'Problem/solution', 'Compare/contrast'],
  'Problem/solution',
  'The article identifies a problem (struggling students) and proposes solutions (what schools can do).'
),
('reading', 6, 'true-false',
  'A biography is typically written in chronological order.',
  NULL, 'true',
  'Biographies usually follow the events of a person''s life from birth onward in time order.'
),

-- Level 7: Literary devices
('reading', 7, 'multiple-choice',
  '"The stars danced in the night sky" is an example of:',
  ARRAY['Simile', 'Metaphor', 'Personification', 'Alliteration'],
  'Personification',
  'Personification gives human qualities (dancing) to non-human things (stars).'
),
('reading', 7, 'true-false',
  'A simile compares two things using "like" or "as".',
  NULL, 'true',
  'Examples: "as brave as a lion" or "runs like the wind" — both use like or as to compare.'
),
('reading', 7, 'fill-in',
  '"Peter Piper picked a peck of pickled peppers" uses the literary device called _____.',
  NULL, 'alliteration',
  'Alliteration is the repetition of the same consonant sound at the start of nearby words.'
),
('reading', 7, 'multiple-choice',
  '"Life is a rollercoaster" is an example of:',
  ARRAY['Simile', 'Metaphor', 'Hyperbole', 'Onomatopoeia'],
  'Metaphor',
  'A metaphor directly states that one thing IS another. This says life IS a rollercoaster (no "like" or "as").'
),
('reading', 7, 'true-false',
  'Hyperbole is a figure of speech that uses extreme exaggeration for effect.',
  NULL, 'true',
  'Example: "I''ve told you a million times!" — not literally a million, but exaggerated for emphasis.'
),

-- Level 8: Author's purpose and tone
('reading', 8, 'multiple-choice',
  'Author''s purpose can be remembered with the acronym PIE. What does PIE stand for?',
  ARRAY['Plan, Instruct, Explain', 'Persuade, Inform, Entertain', 'Predict, Infer, Evaluate', 'Present, Interpret, Express'],
  'Persuade, Inform, Entertain',
  'PIE stands for Persuade (convince), Inform (teach), and Entertain (engage the reader).'
),
('reading', 8, 'true-false',
  'An author who writes to persuade wants you to agree with their point of view.',
  NULL, 'true',
  'Persuasive writing uses arguments, evidence, and emotional appeals to change readers'' opinions.'
),
('reading', 8, 'fill-in',
  'The author''s attitude toward their subject, expressed through word choice, is called _____.',
  NULL, 'tone',
  'Tone can be formal, casual, serious, humorous, hopeful, etc. — revealed through the words the author chooses.'
),
('reading', 8, 'multiple-choice',
  'An editorial arguing for stricter school lunch rules has which author''s purpose?',
  ARRAY['Inform', 'Entertain', 'Persuade', 'Describe'],
  'Persuade',
  'An editorial argues a point of view and uses evidence to persuade readers to agree.'
),
('reading', 8, 'true-false',
  'A textbook chapter about volcanoes is most likely written to entertain.',
  NULL, 'false',
  'Textbook chapters are written to inform — to teach factual information to readers.'
),

-- Level 9: Literary analysis
('reading', 9, 'multiple-choice',
  'The central message or lesson of a story is called the:',
  ARRAY['Plot', 'Theme', 'Climax', 'Setting'],
  'Theme',
  'A theme is the underlying message — such as "hard work pays off" or "friendship matters."'
),
('reading', 9, 'true-false',
  'Foreshadowing is when an author gives early hints about events that will happen later.',
  NULL, 'true',
  'Authors use foreshadowing to create suspense and prepare readers for upcoming events.'
),
('reading', 9, 'fill-in',
  'The turning point — the most intense moment of conflict — in a story is called the _____.',
  NULL, 'climax',
  'The climax is the peak of the story''s tension, after which events move toward resolution.'
),
('reading', 9, 'multiple-choice',
  'A character who changes and grows throughout a story is called:',
  ARRAY['A static character', 'A flat character', 'A dynamic character', 'A foil'],
  'A dynamic character',
  'Dynamic characters undergo significant internal change. Static characters stay the same.'
),
('reading', 9, 'true-false',
  'The setting of a story includes both the time and place of the action.',
  NULL, 'true',
  'Setting = where (place) + when (time period). Both elements shape the mood and events of a story.'
),

-- ============================================================
-- SCIENCE
-- ============================================================

-- Level 1: Living things, plants, and animals
('science', 1, 'multiple-choice',
  'Which of the following is a living thing?',
  ARRAY['Rock', 'Water', 'Tree', 'Cloud'],
  'Tree',
  'Living things grow, reproduce, and respond to their environment. Trees are living organisms.'
),
('science', 1, 'true-false',
  'Plants need sunlight to make their own food.',
  NULL, 'true',
  'Plants use sunlight, water, and carbon dioxide to make food through a process called photosynthesis.'
),
('science', 1, 'fill-in',
  'Animals that eat only plants are called _____.',
  NULL, 'herbivores',
  'Herbivores eat only plants. Carnivores eat only meat. Omnivores eat both.'
),
('science', 1, 'multiple-choice',
  'What do plants need to grow?',
  ARRAY['Only water', 'Only sunlight', 'Sunlight, water, and air', 'Only soil'],
  'Sunlight, water, and air',
  'Plants need sunlight for energy, water for nutrients and transport, and carbon dioxide from the air.'
),
('science', 1, 'true-false',
  'Fish breathe using gills.',
  NULL, 'true',
  'Gills extract oxygen from water. Land animals use lungs to get oxygen from air.'
),

-- Level 2: Animal classification
('science', 2, 'multiple-choice',
  'Which animal is a mammal?',
  ARRAY['Eagle', 'Salmon', 'Dolphin', 'Lizard'],
  'Dolphin',
  'Mammals breathe air, are warm-blooded, and nurse their young with milk. Dolphins are mammals.'
),
('science', 2, 'true-false',
  'Mammals feed their young with milk.',
  NULL, 'true',
  'Producing milk to feed offspring is one of the key traits that defines mammals.'
),
('science', 2, 'fill-in',
  'Animals that eat only meat are called _____.',
  NULL, 'carnivores',
  'Lions, wolves, and eagles are examples of carnivores — meat-eating animals.'
),
('science', 2, 'multiple-choice',
  'What is a habitat?',
  ARRAY['A type of food', 'The natural environment where an animal lives', 'A body part', 'A type of weather'],
  'The natural environment where an animal lives',
  'A habitat provides everything an organism needs: food, shelter, water, and space.'
),
('science', 2, 'true-false',
  'Insects have 6 legs.',
  NULL, 'true',
  'Three pairs of legs (6 total) is a defining feature of all insects. Spiders have 8 legs and are not insects.'
),

-- Level 3: States of matter and weather
('science', 3, 'multiple-choice',
  'Which state of matter has a definite shape and volume?',
  ARRAY['Gas', 'Liquid', 'Solid', 'Vapor'],
  'Solid',
  'Solids have a fixed shape and volume. Liquids have fixed volume but no fixed shape. Gases have neither.'
),
('science', 3, 'true-false',
  'When water freezes, it changes from a liquid to a solid.',
  NULL, 'true',
  'Freezing is the change from liquid to solid. It occurs at 0°C (32°F) for water.'
),
('science', 3, 'fill-in',
  'Water turning into water vapor is called _____.',
  NULL, 'evaporation',
  'Evaporation is when liquid water gains enough energy to become water vapor (a gas).'
),
('science', 3, 'multiple-choice',
  'What causes wind?',
  ARRAY['The rotation of the Earth', 'Differences in air pressure', 'Ocean currents alone', 'The moon''s gravity'],
  'Differences in air pressure',
  'Air moves from areas of high pressure to areas of low pressure, creating wind.'
),
('science', 3, 'true-false',
  'Clouds are made of water droplets or ice crystals.',
  NULL, 'true',
  'When water vapor cools and condenses around tiny particles in the atmosphere, clouds form.'
),

-- Level 4: Earth science and rocks
('science', 4, 'multiple-choice',
  'Which layer of the Earth is the outermost?',
  ARRAY['Inner core', 'Outer core', 'Mantle', 'Crust'],
  'Crust',
  'The Earth is layered like an onion: crust (outer), mantle, outer core, inner core (innermost).'
),
('science', 4, 'true-false',
  'Sedimentary rocks are formed from layers of compressed sediment.',
  NULL, 'true',
  'Sediment — sand, mud, tiny fragments — is deposited in layers and compacted over time into sedimentary rock.'
),
('science', 4, 'fill-in',
  'The continuous movement of water through evaporation, precipitation, and collection is called the water _____.',
  NULL, 'cycle',
  'The water cycle describes how water moves between the ocean, atmosphere, and land in a continuous loop.'
),
('science', 4, 'multiple-choice',
  'What can form at the boundaries of tectonic plates?',
  ARRAY['Only oceans', 'Only valleys', 'Mountains and volcanoes', 'Only deserts'],
  'Mountains and volcanoes',
  'When tectonic plates collide or separate, they can create mountains, volcanoes, and earthquakes.'
),
('science', 4, 'true-false',
  'The movement of tectonic plates can cause earthquakes.',
  NULL, 'true',
  'When plates suddenly slip past each other, they release energy as seismic waves — earthquakes.'
),

-- Level 5: Ecosystems and food chains
('science', 5, 'multiple-choice',
  'In a food chain, organisms that make their own food from sunlight are called:',
  ARRAY['Consumers', 'Decomposers', 'Producers', 'Predators'],
  'Producers',
  'Producers (mainly plants) make their own food through photosynthesis and form the base of all food chains.'
),
('science', 5, 'true-false',
  'A food chain always starts with a producer.',
  NULL, 'true',
  'Energy flows from producers (plants) to consumers (animals) in every food chain.'
),
('science', 5, 'fill-in',
  'An animal that is hunted and eaten by another animal is called _____.',
  NULL, 'prey',
  'Prey are the animals that predators hunt. For example, mice are prey for owls.'
),
('science', 5, 'multiple-choice',
  'What role do decomposers play in an ecosystem?',
  ARRAY['They eat plants', 'They hunt other animals', 'They produce food from sunlight', 'They break down dead organisms'],
  'They break down dead organisms',
  'Decomposers like fungi and bacteria recycle nutrients back into the soil by breaking down dead matter.'
),
('science', 5, 'true-false',
  'Energy decreases as it moves from producers to consumers in a food chain.',
  NULL, 'true',
  'Only about 10% of energy is passed on at each level. The rest is lost as heat.'
),

-- Level 6: Forces and simple machines
('science', 6, 'multiple-choice',
  'Which of the following is NOT a simple machine?',
  ARRAY['Lever', 'Screw', 'Pulley', 'Calculator'],
  'Calculator',
  'The six simple machines are: lever, wheel and axle, pulley, inclined plane, wedge, and screw.'
),
('science', 6, 'true-false',
  'A lever is a rigid bar that pivots on a point called a fulcrum.',
  NULL, 'true',
  'A seesaw is a lever — the board pivots on the central fulcrum point.'
),
('science', 6, 'fill-in',
  'The force that pulls objects toward the Earth is called _____.',
  NULL, 'gravity',
  'Gravity is a fundamental force of attraction. On Earth, it pulls everything toward the center.'
),
('science', 6, 'multiple-choice',
  'Which simple machine is used to make a ramp or staircase?',
  ARRAY['Wheel and axle', 'Lever', 'Inclined plane', 'Pulley'],
  'Inclined plane',
  'An inclined plane is a flat surface tilted at an angle, used to reduce the force needed to lift objects.'
),
('science', 6, 'true-false',
  'Friction always helps objects move faster.',
  NULL, 'false',
  'Friction opposes motion and slows objects down. It can be helpful for grip but it resists movement.'
),

-- Level 7: Chemistry basics
('science', 7, 'multiple-choice',
  'The smallest unit of an element is:',
  ARRAY['A molecule', 'A cell', 'An atom', 'A compound'],
  'An atom',
  'Atoms are the basic building blocks of all matter. They cannot be broken down by chemical means.'
),
('science', 7, 'true-false',
  'A molecule is made up of two or more atoms bonded together.',
  NULL, 'true',
  'Water (H₂O) is a molecule made of 2 hydrogen atoms and 1 oxygen atom bonded together.'
),
('science', 7, 'fill-in',
  'The table that organizes all known chemical elements is called the _____ table.',
  NULL, 'periodic',
  'The Periodic Table of Elements organizes all known elements by their atomic number and properties.'
),
('science', 7, 'multiple-choice',
  'What is the main result of a chemical reaction?',
  ARRAY['Objects change shape only', 'New substances are formed', 'Objects get bigger', 'Only color changes'],
  'New substances are formed',
  'A chemical reaction rearranges atoms to form new substances with different properties.'
),
('science', 7, 'true-false',
  'Water (H₂O) is a compound made of hydrogen and oxygen atoms.',
  NULL, 'true',
  'H₂O means two hydrogen atoms bonded to one oxygen atom, forming the compound water.'
),

-- Level 8: Physics and electricity
('science', 8, 'multiple-choice',
  'What type of energy does a moving object have?',
  ARRAY['Potential energy', 'Thermal energy', 'Chemical energy', 'Kinetic energy'],
  'Kinetic energy',
  'Kinetic energy is the energy of motion. Any moving object has kinetic energy.'
),
('science', 8, 'true-false',
  'A battery converts chemical energy into electrical energy.',
  NULL, 'true',
  'Inside a battery, a chemical reaction produces electrons that flow as electrical current.'
),
('science', 8, 'fill-in',
  'The unit used to measure electrical resistance is the _____.',
  NULL, 'ohm',
  'Resistance, measured in ohms (Ω), describes how much a material opposes the flow of electric current.'
),
('science', 8, 'multiple-choice',
  'What is required for an electrical circuit to work?',
  ARRAY['Only a battery', 'Only wires', 'A complete unbroken path for current to flow', 'A switch must be open'],
  'A complete unbroken path for current to flow',
  'A circuit must be closed (complete) for electricity to flow from the source through the components.'
),
('science', 8, 'true-false',
  'Insulators allow electricity to flow through them easily.',
  NULL, 'false',
  'Insulators (rubber, plastic, wood) resist the flow of electricity. Conductors (metals) allow it to flow.'
),

-- Level 9: Human body and genetics
('science', 9, 'multiple-choice',
  'Which organ pumps blood throughout the body?',
  ARRAY['Brain', 'Lungs', 'Liver', 'Heart'],
  'Heart',
  'The heart is a muscular pump that circulates blood through the body, delivering oxygen and nutrients.'
),
('science', 9, 'true-false',
  'DNA carries genetic information from parents to offspring.',
  NULL, 'true',
  'DNA (deoxyribonucleic acid) is the molecule that contains the genetic instructions for all living organisms.'
),
('science', 9, 'fill-in',
  'The basic unit of heredity passed from parent to child is called a _____.',
  NULL, 'gene',
  'Genes are segments of DNA that code for specific traits, like eye color or blood type.'
),
('science', 9, 'multiple-choice',
  'What is the function of red blood cells?',
  ARRAY['Fight infection', 'Produce hormones', 'Carry oxygen through the body', 'Digest food'],
  'Carry oxygen through the body',
  'Red blood cells contain hemoglobin, which binds to oxygen in the lungs and transports it to all body tissues.'
),
('science', 9, 'true-false',
  'The nervous system sends electrical signals throughout the body to control functions.',
  NULL, 'true',
  'The nervous system, including the brain and nerves, uses electrical impulses to coordinate all body activities.'
),

-- ============================================================
-- WRITING
-- ============================================================

-- Level 1: Capitalization, punctuation, and basic sentences
('writing', 1, 'multiple-choice',
  'Which sentence uses correct punctuation?',
  ARRAY['where are you going', 'Where are you going?', 'Where are you going', 'where are you going?'],
  'Where are you going?',
  'Questions begin with a capital letter and end with a question mark.'
),
('writing', 1, 'true-false',
  'Every sentence must begin with a capital letter.',
  NULL, 'true',
  'Capitalizing the first letter signals the start of a new sentence.'
),
('writing', 1, 'fill-in',
  'A sentence that asks a question ends with a _____ mark.',
  NULL, 'question',
  'Question marks signal that a sentence is asking something. Statements end with a period.'
),
('writing', 1, 'multiple-choice',
  'Which of these words should always be capitalized?',
  ARRAY['dog', 'fast', 'happy', 'london'],
  'london',
  'London is a proper noun — the name of a specific city. Proper nouns are always capitalized.'
),
('writing', 1, 'true-false',
  'A complete sentence must have both a subject and a verb.',
  NULL, 'true',
  'The subject tells who or what the sentence is about. The verb tells what the subject does or is.'
),

-- Level 2: Parts of speech
('writing', 2, 'multiple-choice',
  'Which word is a verb?',
  ARRAY['slowly', 'beautiful', 'jump', 'chair'],
  'jump',
  'Verbs express actions or states of being. "Jump" is an action word.'
),
('writing', 2, 'true-false',
  'An adjective describes a noun.',
  NULL, 'true',
  'Adjectives modify nouns by telling what kind, how many, or which one — e.g., "big red balloon."'
),
('writing', 2, 'fill-in',
  'A word that names a person, place, or thing is called a _____.',
  NULL, 'noun',
  'Nouns are the words we use to name everything around us: teacher, city, happiness, dog.'
),
('writing', 2, 'multiple-choice',
  'In "The happy dog barked loudly," which word is the adjective?',
  ARRAY['dog', 'barked', 'happy', 'loudly'],
  'happy',
  '"Happy" describes the noun "dog." "Loudly" is an adverb (it describes the verb "barked").'
),
('writing', 2, 'true-false',
  '"Run" and "jump" are both verbs.',
  NULL, 'true',
  'Both words describe actions, which makes them verbs.'
),

-- Level 3: Sentences, fragments, and run-ons
('writing', 3, 'multiple-choice',
  'Which of these is a complete sentence?',
  ARRAY['Running fast.', 'When she left.', 'The dog ran.', 'A big red ball.'],
  'The dog ran.',
  '"The dog ran" has a subject (the dog) and a verb (ran). The others are fragments — they are incomplete.'
),
('writing', 3, 'true-false',
  'A sentence fragment is missing either a subject or a verb.',
  NULL, 'true',
  'Fragments are incomplete sentences. "Running fast." has no subject — who is running?'
),
('writing', 3, 'fill-in',
  'Two complete sentences joined without proper punctuation or a conjunction is called a _____ sentence.',
  NULL, 'run-on',
  'Example: "I went to the store I bought milk" — this needs a period, semicolon, or conjunction.'
),
('writing', 3, 'multiple-choice',
  'How can you fix a run-on sentence?',
  ARRAY['Add more adjectives', 'Add an exclamation mark', 'Remove the subject', 'Split it into two sentences or add a conjunction'],
  'Split it into two sentences or add a conjunction',
  'You can use a period, semicolon, or conjunctions like "and," "but," "so," or "because."'
),
('writing', 3, 'true-false',
  '"I went to the store I bought milk" is a run-on sentence.',
  NULL, 'true',
  'Two complete thoughts ("I went to the store" and "I bought milk") are joined without punctuation.'
),

-- Level 4: Paragraph structure
('writing', 4, 'multiple-choice',
  'The sentence that states the main idea of a paragraph is called the:',
  ARRAY['Concluding sentence', 'Topic sentence', 'Detail sentence', 'Transition sentence'],
  'Topic sentence',
  'The topic sentence introduces what the paragraph will be about. It is usually the first sentence.'
),
('writing', 4, 'true-false',
  'A good paragraph should focus on one main idea.',
  NULL, 'true',
  'All sentences in a paragraph should relate to the topic sentence. New ideas belong in new paragraphs.'
),
('writing', 4, 'fill-in',
  'The last sentence of a paragraph that wraps up the main idea is called the _____ sentence.',
  NULL, 'concluding',
  'A concluding sentence restates or summarizes the main point and brings the paragraph to a close.'
),
('writing', 4, 'multiple-choice',
  'What is the purpose of supporting details in a paragraph?',
  ARRAY['To introduce a new topic', 'To end the paragraph', 'To back up and explain the main idea', 'To add unrelated facts'],
  'To back up and explain the main idea',
  'Supporting details — facts, examples, descriptions — develop and strengthen the topic sentence.'
),
('writing', 4, 'true-false',
  'A paragraph should typically begin with a topic sentence.',
  NULL, 'true',
  'Starting with the topic sentence tells the reader what to expect and gives the paragraph a clear focus.'
),

-- Level 5: Transitions and linking ideas
('writing', 5, 'multiple-choice',
  'Which transition word shows CONTRAST?',
  ARRAY['Furthermore', 'Additionally', 'However', 'Therefore'],
  'However',
  '"However" signals a change in direction or an opposing idea. "Furthermore" and "additionally" add information.'
),
('writing', 5, 'true-false',
  'Transition words help connect ideas between sentences and paragraphs.',
  NULL, 'true',
  'Transitions make writing flow smoothly by showing how ideas relate to each other.'
),
('writing', 5, 'fill-in',
  'Words like "first," "then," and "finally" are called _____ words.',
  NULL, 'transition',
  'Transition words guide the reader through the sequence of ideas or events.'
),
('writing', 5, 'multiple-choice',
  'Which transition signals cause and effect?',
  ARRAY['Although', 'On the other hand', 'For example', 'As a result'],
  'As a result',
  '"As a result" shows that what follows is a consequence of something previously stated.'
),
('writing', 5, 'true-false',
  '"In addition" and "furthermore" both signal that more information is being added.',
  NULL, 'true',
  'These additive transitions tell the reader that the writer has more evidence or examples to share.'
),

-- Level 6: Essay structure
('writing', 6, 'multiple-choice',
  'What are the three main parts of a basic essay?',
  ARRAY['Opening, middle, closing', 'Title, paragraphs, summary', 'Hook, facts, opinion', 'Introduction, body, conclusion'],
  'Introduction, body, conclusion',
  'Every essay has an introduction (presents the topic), body (develops it), and conclusion (wraps it up).'
),
('writing', 6, 'true-false',
  'The introduction of an essay should include a thesis statement.',
  NULL, 'true',
  'The thesis statement presents the main argument of the essay and tells the reader what to expect.'
),
('writing', 6, 'fill-in',
  'A sentence that states the central argument of an essay is called the _____ statement.',
  NULL, 'thesis',
  'The thesis is the writer''s main claim. Every paragraph in the body should support it.'
),
('writing', 6, 'multiple-choice',
  'How many body paragraphs does a standard five-paragraph essay have?',
  ARRAY['1', '2', '3', '4'],
  '3',
  'A five-paragraph essay has 1 introduction + 3 body paragraphs + 1 conclusion.'
),
('writing', 6, 'true-false',
  'The conclusion of an essay should introduce brand new main points.',
  NULL, 'false',
  'The conclusion restates and reflects on the thesis and key points. New arguments belong in the body.'
),

-- Level 7: Figurative language in writing
('writing', 7, 'multiple-choice',
  '"She was as brave as a lion" is an example of:',
  ARRAY['Metaphor', 'Personification', 'Simile', 'Hyperbole'],
  'Simile',
  'A simile uses "like" or "as" to compare. This sentence uses "as" to compare her bravery to a lion.'
),
('writing', 7, 'true-false',
  'Using figurative language makes writing more vivid and engaging.',
  NULL, 'true',
  'Figurative language creates images and emotions that plain language cannot, drawing readers in.'
),
('writing', 7, 'fill-in',
  'Giving human qualities to non-human things is called _____.',
  NULL, 'personification',
  'Example: "The wind whispered through the trees" — wind cannot whisper, but this makes the description vivid.'
),
('writing', 7, 'multiple-choice',
  '"I''ve told you a million times!" is an example of:',
  ARRAY['Simile', 'Metaphor', 'Alliteration', 'Hyperbole'],
  'Hyperbole',
  'Hyperbole is extreme exaggeration for effect. No one was literally told something a million times.'
),
('writing', 7, 'true-false',
  'A metaphor uses "like" or "as" to compare two things.',
  NULL, 'false',
  'Similes use "like" or "as." Metaphors make a direct comparison: "Life is a journey" — no "like" or "as."'
),

-- Level 8: Argument writing
('writing', 8, 'multiple-choice',
  'What is the purpose of including a counterargument in persuasive writing?',
  ARRAY['To confuse the reader', 'To repeat your main point', 'To end the essay', 'To acknowledge and address opposing views'],
  'To acknowledge and address opposing views',
  'Addressing counterarguments shows critical thinking and makes your argument stronger and more credible.'
),
('writing', 8, 'true-false',
  'Evidence in an argument should be relevant and from credible sources.',
  NULL, 'true',
  'Strong arguments rely on facts, data, and expert opinion — not just personal feelings.'
),
('writing', 8, 'fill-in',
  'In argument writing, the author''s main position or assertion is called their _____.',
  NULL, 'claim',
  'The claim is the arguable statement the writer defends. It is supported by evidence and reasoning.'
),
('writing', 8, 'multiple-choice',
  'Which is the strongest type of evidence for an argument?',
  ARRAY['Personal opinion', 'What a friend said', 'A guess', 'Reliable statistics and research'],
  'Reliable statistics and research',
  'Evidence from credible research is objective and verifiable, making it the most persuasive support.'
),
('writing', 8, 'true-false',
  'A good argument only presents one side of an issue.',
  NULL, 'false',
  'Strong arguments acknowledge opposing views and explain why the writer''s position is still more valid.'
),

-- Level 9: Writing craft and style
('writing', 9, 'multiple-choice',
  'The unique personality and perspective an author expresses through their writing is called their:',
  ARRAY['Tone', 'Mood', 'Style', 'Voice'],
  'Voice',
  'Voice is the writer''s individual "sound" — their personality, perspective, and way of expressing ideas.'
),
('writing', 9, 'true-false',
  'Varying sentence length makes writing more interesting and readable.',
  NULL, 'true',
  'Mixing short, punchy sentences with longer ones creates rhythm and prevents writing from feeling monotonous.'
),
('writing', 9, 'fill-in',
  'The emotional atmosphere or feeling a piece of writing creates in the reader is called the _____.',
  NULL, 'mood',
  'Mood is the emotional effect on the reader — suspense, joy, sadness. Tone is the author''s attitude.'
),
('writing', 9, 'multiple-choice',
  '"Show, don''t tell" in writing means:',
  ARRAY['Use more adjectives', 'Write longer sentences', 'Add more dialogue', 'Use actions and details instead of simply stating emotions'],
  'Use actions and details instead of simply stating emotions',
  'Instead of "She was sad," show it: "She stared at the floor, blinking back tears." This is more powerful.'
),
('writing', 9, 'true-false',
  'Editing and revising are exactly the same thing.',
  NULL, 'false',
  'Revising addresses content (ideas, structure, clarity). Editing focuses on mechanics (spelling, grammar, punctuation).'
);
