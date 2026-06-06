-- Coding questions — Beginner (levels 1–3): block/visual concepts

INSERT INTO public.questions (subject, level, type, prompt, options, answer, explanation) VALUES
-- Level 1
('coding', 1, 'multiple-choice',
  'What does a loop do in programming?',
  ARRAY['Runs code once', 'Repeats code multiple times', 'Stops the program', 'Defines a variable'],
  'Repeats code multiple times',
  'A loop lets you run the same block of code multiple times without rewriting it.'
),
('coding', 1, 'true-false',
  'A sequence in programming means instructions are run in order, one after another.',
  NULL, 'true',
  'Sequence is one of the core building blocks: steps execute top-to-bottom.'
),
('coding', 1, 'multiple-choice',
  'Which of these is an example of a condition?',
  ARRAY['Print "Hello"', 'Repeat 5 times', 'If it is raining, bring an umbrella', 'Move forward'],
  'If it is raining, bring an umbrella',
  'A condition checks whether something is true or false before deciding what to do next.'
),
('coding', 1, 'drag-drop',
  'Arrange these steps in order to make a sandwich: [Put filling on bread] [Eat the sandwich] [Get two slices of bread] [Put the slices together]',
  ARRAY['Put filling on bread', 'Eat the sandwich', 'Get two slices of bread', 'Put the slices together'],
  'Get two slices of bread,Put filling on bread,Put the slices together,Eat the sandwich',
  'Correct sequence matters — just like instructions in a program.'
),
('coding', 1, 'fill-in',
  'Complete the sentence: A _____ is a step-by-step set of instructions that a computer follows.',
  NULL, 'algorithm',
  'An algorithm is any defined sequence of steps to solve a problem.'
),

-- Level 2
('coding', 2, 'multiple-choice',
  'A loop that runs exactly 5 times uses which number to control it?',
  ARRAY['0', '5', '10', '100'],
  '5',
  'You tell the loop how many times to repeat by specifying the count.'
),
('coding', 2, 'true-false',
  'An "if/else" block runs the "else" code when the condition is FALSE.',
  NULL, 'true',
  'If the condition is true the "if" branch runs; otherwise the "else" branch runs.'
),
('coding', 2, 'fill-in',
  'A piece of code that can be reused by giving it a name is called a _____.',
  NULL, 'function',
  'Functions let you write code once and call it by name whenever you need it.'
),
('coding', 2, 'multiple-choice',
  'What is the output of: repeat 3 times → print "hi"?',
  ARRAY['hi', 'hi hi hi', 'hi\nhi\nhi', '3'],
  'hi\nhi\nhi',
  'The print runs 3 times, once per loop iteration, each on its own line.'
),
('coding', 2, 'drag-drop',
  'Arrange these code blocks to print numbers 1, 2, 3: [print counter] [set counter = 1] [repeat 3 times] [counter = counter + 1]',
  ARRAY['print counter', 'set counter = 1', 'repeat 3 times', 'counter = counter + 1'],
  'set counter = 1,repeat 3 times,print counter,counter = counter + 1',
  'Initialize first, then loop, then print and increment inside the loop.'
),

-- Level 3
('coding', 3, 'true-false',
  'A variable can store different values at different points in a program.',
  NULL, 'true',
  'Variables are named containers whose value can change as the program runs.'
),
('coding', 3, 'multiple-choice',
  'Which best describes a "bug" in programming?',
  ARRAY['A fast program', 'An error or mistake in the code', 'A type of loop', 'Extra comments'],
  'An error or mistake in the code',
  'A bug is any flaw that causes a program to behave unexpectedly.'
),
('coding', 3, 'fill-in',
  'Finding and fixing bugs in code is called _____.',
  NULL, 'debugging',
  'Debugging is the process of identifying and correcting errors in a program.'
),
('coding', 3, 'multiple-choice',
  'A nested loop is:',
  ARRAY['A loop inside another loop', 'A loop that never ends', 'A loop that runs once', 'Two loops side by side'],
  'A loop inside another loop',
  'Nesting lets you iterate over combinations, like rows and columns in a grid.'
),
('coding', 3, 'true-false',
  'Comments in code are ignored by the computer and are written for human readers.',
  NULL, 'true',
  'Comments explain the code to developers without affecting how it runs.'
),

-- Intermediate (levels 4–6): Python fundamentals

-- Level 4
('coding', 4, 'fill-in',
  'Complete the Python statement to store the number 5: x = ___',
  NULL, '5',
  'Assignment stores a value in a variable: x = 5'
),
('coding', 4, 'multiple-choice',
  'What does "print()" do in Python?',
  ARRAY['Stores a value', 'Displays output to the screen', 'Creates a loop', 'Defines a function'],
  'Displays output to the screen',
  'print() writes its argument to standard output.'
),
('coding', 4, 'true-false',
  'In Python, variable names are case-sensitive (myVar and myvar are different).',
  NULL, 'true',
  'Python treats uppercase and lowercase letters as distinct in identifiers.'
),
('coding', 4, 'fill-in',
  'What is the result of 3 + 4 * 2 in Python? ___',
  NULL, '11',
  'Python follows order of operations: multiplication before addition. 4 * 2 = 8, then 3 + 8 = 11.'
),
('coding', 4, 'multiple-choice',
  'Which symbol is used for comments in Python?',
  ARRAY['/', '//', '#', '--'],
  '#',
  'Everything after # on a line is treated as a comment and ignored by Python.'
),

-- Level 5
('coding', 5, 'fill-in',
  'Which Python keyword is used to define a function? ___ greet():',
  NULL, 'def',
  'def keyword declares a function: def greet():'
),
('coding', 5, 'multiple-choice',
  'What does the "return" statement do in a Python function?',
  ARRAY['Prints a value', 'Ends the program', 'Sends a value back to the caller', 'Starts a loop'],
  'Sends a value back to the caller',
  'return exits the function and passes the specified value back to where it was called.'
),
('coding', 5, 'true-false',
  'A Python list can hold items of different types (e.g., numbers and strings).',
  NULL, 'true',
  'Python lists are heterogeneous — they can mix integers, strings, booleans, etc.'
),
('coding', 5, 'fill-in',
  'Access the first item of a list called "items": items[___]',
  NULL, '0',
  'Python uses zero-based indexing — the first element is at index 0.'
),
('coding', 5, 'multiple-choice',
  'What does len(["a", "b", "c"]) return?',
  ARRAY['0', '1', '3', '4'],
  '3',
  'len() returns the number of items in the list, which is 3 here.'
),

-- Level 6
('coding', 6, 'fill-in',
  'Complete the for loop: for i in ___(5): — to iterate 5 times.',
  NULL, 'range',
  'range(5) produces numbers 0–4, giving exactly 5 iterations.'
),
('coding', 6, 'multiple-choice',
  'What is a Python dictionary?',
  ARRAY['An ordered list', 'A collection of key-value pairs', 'A type of loop', 'A built-in function'],
  'A collection of key-value pairs',
  'Dicts map keys to values: {"name": "Alice", "age": 10}'
),
('coding', 6, 'true-false',
  'In Python, indentation is required to define code blocks (like function bodies and loops).',
  NULL, 'true',
  'Python uses indentation instead of braces — incorrect indentation causes errors.'
),
('coding', 6, 'fill-in',
  'To add an item to a Python list called "nums", use: nums._____(42)',
  NULL, 'append',
  'list.append(item) adds the item to the end of the list.'
),
('coding', 6, 'multiple-choice',
  'What does this Python code print?  x = 10\nif x > 5:\n    print("big")\nelse:\n    print("small")',
  ARRAY['small', 'big', 'nothing', 'error'],
  'big',
  '10 > 5 is True, so the "if" branch runs and prints "big".'
),

-- Advanced (levels 7–9): JavaScript + OOP

-- Level 7
('coding', 7, 'multiple-choice',
  'What does document.getElementById("btn") return in JavaScript?',
  ARRAY['A string', 'A number', 'An HTML element', 'A CSS class'],
  'An HTML element',
  'getElementById finds the DOM element with the given id and returns it as an object.'
),
('coding', 7, 'fill-in',
  'Declare a variable in JavaScript that cannot be reassigned: _____ PI = 3.14;',
  NULL, 'const',
  'const declares a block-scoped constant that cannot be reassigned.'
),
('coding', 7, 'true-false',
  'In JavaScript, === checks both value AND type (strict equality).',
  NULL, 'true',
  '=== does not coerce types — 5 === "5" is false.'
),
('coding', 7, 'multiple-choice',
  'Which method adds an event listener to a button element in JS?',
  ARRAY['button.onClick()', 'button.addEvent()', 'button.addEventListener()', 'button.on()'],
  'button.addEventListener()',
  'addEventListener(event, handler) is the standard DOM API for binding events.'
),
('coding', 7, 'fill-in',
  'In JavaScript, an arrow function is written as: const add = (a, b) => _____',
  NULL, 'a + b',
  'Arrow functions return the expression directly when written without braces.'
),

-- Level 8
('coding', 8, 'true-false',
  'In JavaScript, classes are defined using the "class" keyword.',
  NULL, 'true',
  'ES6 introduced class syntax: class Animal { constructor() {} }'
),
('coding', 8, 'multiple-choice',
  'What is inheritance in OOP?',
  ARRAY['Hiding internal data', 'A class acquiring properties from another class', 'Running code repeatedly', 'Storing key-value pairs'],
  'A class acquiring properties from another class',
  'Inheritance lets a child class reuse and extend the behavior of a parent class.'
),
('coding', 8, 'fill-in',
  'In JavaScript, use _____ to call the parent class constructor from a child class.',
  NULL, 'super()',
  'super() invokes the parent constructor inside a derived class constructor.'
),
('coding', 8, 'multiple-choice',
  'What does "encapsulation" mean in OOP?',
  ARRAY['Repeating code', 'Bundling data and methods that operate on that data', 'Creating multiple objects', 'Running code asynchronously'],
  'Bundling data and methods that operate on that data',
  'Encapsulation keeps internal state private and exposes behavior through methods.'
),
('coding', 8, 'true-false',
  'JavaScript arrays have a .map() method that returns a new array.',
  NULL, 'true',
  'arr.map(fn) applies fn to every element and returns a new array of results.'
),

-- Level 9
('coding', 9, 'fill-in',
  'Complete the async function signature: _____ function fetchData() {}',
  NULL, 'async',
  'The async keyword marks a function as asynchronous, enabling use of await inside it.'
),
('coding', 9, 'multiple-choice',
  'What does "await" do inside an async function?',
  ARRAY['Creates a loop', 'Pauses execution until a Promise resolves', 'Throws an error', 'Defines a variable'],
  'Pauses execution until a Promise resolves',
  'await suspends the async function until the awaited Promise settles, then resumes.'
),
('coding', 9, 'true-false',
  'A Promise in JavaScript represents a value that may be available now, in the future, or never.',
  NULL, 'true',
  'Promises model async operations and can be in pending, fulfilled, or rejected state.'
),
('coding', 9, 'fill-in',
  'To handle errors from a rejected Promise, use try { ... } _____ (e) { ... }',
  NULL, 'catch',
  'try/catch blocks let you handle exceptions thrown by awaited Promises.'
),
('coding', 9, 'multiple-choice',
  'Which Array method executes requests in parallel and resolves when all complete?',
  ARRAY['Promise.race()', 'Promise.all()', 'Promise.any()', 'async.parallel()'],
  'Promise.all()',
  'Promise.all(iterable) waits for every Promise in the array to resolve, returning all results.'
);
