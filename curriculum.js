export const TRACKS = [
  { id: "python", name: "Python", mark: "Py", detail: "Readable syntax · automation · data" },
  { id: "javascript", name: "JavaScript", mark: "Js", detail: "The web · interaction · asynchronous code" },
  { id: "rust", name: "Rust", mark: "Rs", detail: "Ownership · systems · reliable programs" },
  { id: "sql", name: "SQL", mark: "Sq", detail: "Relational thinking · queries · data shape" }
];

const CHAPTER_DATA = [
  {
    title: "Think in systems",
    theme: "Start with a model",
    summary: "Turn a vague task into inputs, transformations, and observable results.",
    levels: ["The shape of a problem", "Inputs and outputs", "Decomposition", "Sequence and order", "State and change", "Trace a small example", "Write useful pseudocode", "Name the constraints", "Choose a test case", "Your first complete model"],
    focus: "Make the problem visible before writing the solution.",
    hint: "Write one concrete input and the exact output you expect. Then describe the smallest transformation between them.",
    check: "Which first step makes an unfamiliar programming problem easier to solve?",
    choices: ["State the inputs, expected output, and constraints", "Write every line before testing anything", "Choose syntax before understanding the task", "Hide edge cases until the end"],
    answer: 0,
    challenge: "Describe a tiny real-world task as inputs, steps, and an output that can be checked.",
    snippets: {
      python: "name = \"Ada\"\nmessage = f\"Hello, {name}\"\nprint(message)",
      javascript: "const name = \"Ada\";\nconst message = `Hello, ${name}`;\nconsole.log(message);",
      rust: "fn main() {\n    let name = \"Ada\";\n    println!(\"Hello, {name}\");\n}",
      sql: "SELECT 'Ada' AS name,\n       'Hello, Ada' AS message;"
    }
  },
  {
    title: "Values and types",
    theme: "Know what data means",
    summary: "Understand values, types, conversion, equality, and the cost of ambiguity.",
    levels: ["Values are data", "Numbers and precision", "Text and characters", "True and false", "Collections of values", "Types as contracts", "Convert with intent", "Compare values safely", "Missing values", "Design a clear data shape"],
    focus: "Choose a representation that matches the meaning of the data.",
    hint: "Ask what the value represents, not just how it is stored. Then check which operations make sense for that type.",
    check: "Why should a program make data types explicit?",
    choices: ["Types clarify which operations are valid", "Types remove the need for tests", "Every value should be text", "A type guarantees that data is correct"],
    answer: 0,
    challenge: "Create a small record with a name, an active flag, and a count. Explain the type of each field.",
    snippets: {
      python: "label = \"chapters\"\ncount = 15\nactive = True\nprint(label, count, active)",
      javascript: "const label = \"chapters\";\nconst count = 15;\nconst active = true;\nconsole.log(label, count, active);",
      rust: "fn main() {\n    let label: &str = \"chapters\";\n    let count: u32 = 15;\n    let active: bool = true;\n    println!(\"{label} {count} {active}\");\n}",
      sql: "SELECT 'chapters'::text AS label,\n       15::integer AS count,\n       TRUE AS active;"
    }
  },
  {
    title: "Decisions and logic",
    theme: "Make branches readable",
    summary: "Build conditions from clear facts and keep every path understandable.",
    levels: ["A condition is a question", "If and else", "Combine conditions", "Truth tables", "Order of evaluation", "Guard clauses", "Nested decisions", "Exhaustive cases", "Boundary decisions", "Readable decision trees"],
    focus: "Make every branch answer one understandable question.",
    hint: "Translate the condition into a sentence. If the sentence is hard to explain, split it into smaller named checks.",
    check: "What makes a conditional easier to review?",
    choices: ["A clear condition with deliberate branches", "Deep nesting with repeated expressions", "Several unrelated decisions on one line", "A default branch that hides invalid input"],
    answer: 0,
    challenge: "Write a decision that handles a normal case, a boundary case, and an invalid case separately.",
    snippets: {
      python: "score = 82\nif score >= 60:\n    result = \"ready\"\nelse:\n    result = \"practice\"\nprint(result)",
      javascript: "const score = 82;\nconst result = score >= 60 ? \"ready\" : \"practice\";\nconsole.log(result);",
      rust: "fn main() {\n    let score = 82;\n    let result = if score >= 60 { \"ready\" } else { \"practice\" };\n    println!(\"{result}\");\n}",
      sql: "SELECT CASE\n  WHEN 82 >= 60 THEN 'ready'\n  ELSE 'practice'\nEND AS result;"
    }
  },
  {
    title: "Loops and repetition",
    theme: "Repeat with a stopping rule",
    summary: "Model repetition, loop state, termination, and the cases that break assumptions.",
    levels: ["Why loops exist", "Counted repetition", "Loop over a collection", "While a condition holds", "Update loop state", "Stop and skip deliberately", "Nested loops", "Avoid infinite repetition", "Trace iteration by iteration", "Choose the simplest loop"],
    focus: "State what changes on each iteration and why the loop stops.",
    hint: "Make a three-row trace table: current item, state before, state after. Include the final condition check.",
    check: "What should a loop always make clear?",
    choices: ["What changes and what ends the repetition", "How to repeat forever", "How to hide the current state", "How to avoid checking the condition"],
    answer: 0,
    challenge: "Process a short list and record the running total after each item.",
    snippets: {
      python: "values = [2, 4, 6]\ntotal = 0\nfor value in values:\n    total += value\nprint(total)",
      javascript: "const values = [2, 4, 6];\nlet total = 0;\nfor (const value of values) total += value;\nconsole.log(total);",
      rust: "fn main() {\n    let values = [2, 4, 6];\n    let mut total = 0;\n    for value in values { total += value; }\n    println!(\"{total}\");\n}",
      sql: "WITH values(n) AS (VALUES (2), (4), (6))\nSELECT SUM(n) AS total FROM values;"
    }
  },
  {
    title: "Functions and boundaries",
    theme: "Give work a name",
    summary: "Design small functions with explicit inputs, predictable outputs, and one responsibility.",
    levels: ["A function has a job", "Parameters and arguments", "Return a result", "Local scope", "Pure transformations", "Side effects", "Default values", "Compose small functions", "Name responsibilities", "Test a function in isolation"],
    focus: "Keep the contract of each function smaller than the problem around it.",
    hint: "Write the function contract first: input, output, and one sentence describing the work.",
    check: "Which function design is easiest to test?",
    choices: ["A focused function with explicit inputs and output", "A function that reads and changes unrelated global state", "A function that performs five unrelated jobs", "A function with hidden input assumptions"],
    answer: 0,
    challenge: "Extract a repeated transformation into a function and test it with two different inputs.",
    snippets: {
      python: "def double(value):\n    return value * 2\n\nprint(double(6))",
      javascript: "function double(value) {\n  return value * 2;\n}\nconsole.log(double(6));",
      rust: "fn double(value: i32) -> i32 { value * 2 }\n\nfn main() { println!(\"{}\", double(6)); }",
      sql: "SELECT value, value * 2 AS doubled\nFROM (VALUES (6)) AS input(value);"
    }
  },
  {
    title: "Collections and structure",
    theme: "Group related information",
    summary: "Choose lists, maps, sets, and records based on how data is accessed and changed.",
    levels: ["A collection has a shape", "Lists and sequences", "Index and iteration", "Maps and key lookup", "Sets and uniqueness", "Records and objects", "Transform collections", "Filter with a rule", "Group related data", "Choose the right structure"],
    focus: "Choose a structure that makes the common operation clear.",
    hint: "Describe how you need to retrieve the information: by position, by key, by uniqueness, or by named field.",
    check: "Which structure is best when each item needs a named field?",
    choices: ["A record or object", "A string containing every field", "A list of unrelated positions only", "A boolean flag"],
    answer: 0,
    challenge: "Represent three learners with a name and a completed-level count, then retrieve one learner by name.",
    snippets: {
      python: "learners = [\n    {\"name\": \"Mina\", \"levels\": 4},\n    {\"name\": \"Noor\", \"levels\": 7},\n]\nprint(learners[1][\"name\"])",
      javascript: "const learners = [\n  { name: \"Mina\", levels: 4 },\n  { name: \"Noor\", levels: 7 },\n];\nconsole.log(learners[1].name);",
      rust: "struct Learner { name: &'static str, levels: u8 }\nfn main() {\n    let learner = Learner { name: \"Mina\", levels: 4 };\n    println!(\"{}: {}\", learner.name, learner.levels);\n}",
      sql: "SELECT * FROM (VALUES\n  ('Mina', 4), ('Noor', 7)\n) AS learners(name, levels);"
    }
  },
  {
    title: "Text and parsing",
    theme: "Treat text as structured input",
    summary: "Work with strings, normalization, parsing, formatting, and untrusted text boundaries.",
    levels: ["Text is a sequence", "Join and split", "Search for a pattern", "Normalize input", "Format output", "Parse structured text", "Handle whitespace", "Unicode awareness", "Validate a field", "Design a parsing pipeline"],
    focus: "Separate raw text from the structured value your program needs.",
    hint: "Keep the original input, normalize a copy, then validate the exact format you expect.",
    check: "Why should input normalization and validation be separate steps?",
    choices: ["They solve different problems: consistent form and acceptable meaning", "Normalization proves the input is safe", "Validation should silently rewrite every value", "They are always interchangeable"],
    answer: 0,
    challenge: "Take a full name, trim extra spaces, and explain which invalid cases should be rejected.",
    snippets: {
      python: "raw = \"  strata academy  \"\nclean = raw.strip()\nprint(clean.title())",
      javascript: "const raw = \"  strata academy  \";\nconst clean = raw.trim();\nconsole.log(clean.toLowerCase());",
      rust: "fn main() {\n    let raw = \"  strata academy  \";\n    let clean = raw.trim();\n    println!(\"{clean}\");\n}",
      sql: "SELECT TRIM('  strata academy  ') AS clean_text;"
    }
  },
  {
    title: "Errors and debugging",
    theme: "Use evidence, not guesses",
    summary: "Read errors, reproduce failures, isolate causes, and turn fixes into regression tests.",
    levels: ["An error is evidence", "Read the error location", "Reproduce the smallest failure", "Inspect runtime values", "Trace a call stack", "Separate cause and symptom", "Handle expected failures", "Improve error messages", "Add a regression test", "Debug with a repeatable method"],
    focus: "Change one hypothesis at a time and preserve the failing example.",
    hint: "Do not edit several lines at once. Reproduce the failure, inspect the nearest value, and test one explanation.",
    check: "What is the best first response to an unfamiliar error?",
    choices: ["Read the message and reproduce the smallest failing case", "Delete the line mentioned by the error", "Rewrite the whole program immediately", "Ignore the error if the screen still loads"],
    answer: 0,
    challenge: "Create a deliberate small error, explain what evidence reveals its cause, then correct it.",
    snippets: {
      python: "values = [3, 5, 8]\ntry:\n    print(values[3])\nexcept IndexError as error:\n    print(type(error).__name__)",
      javascript: "const values = [3, 5, 8];\nconst index = 3;\nconsole.log(values[index] ?? \"No item at that index\");",
      rust: "fn main() {\n    let values = [3, 5, 8];\n    println!(\"{:?}\", values.get(3));\n}",
      sql: "SELECT CASE WHEN 3 < 3 THEN 'valid index'\n            ELSE 'check the boundary' END AS diagnosis;"
    }
  },
  {
    title: "Modules and interfaces",
    theme: "Make pieces work together",
    summary: "Organize code into modules and define stable contracts between components and APIs.",
    levels: ["Why modules matter", "Import and export", "Keep interfaces small", "Separate concerns", "Model an API request", "Validate a response", "Handle asynchronous work", "Respect failure boundaries", "Document a contract", "Connect components deliberately"],
    focus: "Treat every boundary as a contract with inputs, outputs, and failure cases.",
    hint: "Write down exactly what one module promises and what it does not promise.",
    check: "What belongs in a clear module interface?",
    choices: ["The smallest public contract another module needs", "Every internal variable and implementation detail", "Undocumented assumptions", "A promise that failures never happen"],
    answer: 0,
    challenge: "Sketch a small module that accepts a request, validates it, and returns a predictable result.",
    snippets: {
      python: "def make_greeting(name: str) -> str:\n    return f\"Hello, {name}\"\n\nprint(make_greeting(\"Mina\"))",
      javascript: "export function makeGreeting(name) {\n  return `Hello, ${name}`;\n}\nconsole.log(makeGreeting(\"Mina\"));",
      rust: "fn make_greeting(name: &str) -> String {\n    format!(\"Hello, {name}\")\n}\nfn main() { println!(\"{}\", make_greeting(\"Mina\")); }",
      sql: "CREATE VIEW greetings AS\nSELECT 'Mina' AS name, 'Hello, Mina' AS message;\nSELECT * FROM greetings;"
    }
  },
  {
    title: "Data modeling",
    theme: "Give information a durable shape",
    summary: "Model entities, relationships, constraints, and the difference between source and derived data.",
    levels: ["Model the real thing", "Entities and attributes", "Identity and keys", "Relationships", "Normalize repeated facts", "Choose constraints", "Represent optional data", "Derived values", "Schema evolution", "Review a data model"],
    focus: "Make invalid states difficult to represent and valid states easy to understand.",
    hint: "List the facts that must remain true, then express those rules as types, constraints, or validation.",
    check: "What is the main purpose of a data constraint?",
    choices: ["Protect an important rule at the boundary where data is stored", "Make the schema harder to read", "Replace every application test", "Allow inconsistent records"],
    answer: 0,
    challenge: "Model a course and its lessons. Identify the primary key and one relationship rule.",
    snippets: {
      python: "lesson = {\n    \"id\": 12,\n    \"chapter_id\": 2,\n    \"title\": \"Types as contracts\"\n}\nprint(lesson[\"title\"])",
      javascript: "const lesson = {\n  id: 12,\n  chapterId: 2,\n  title: \"Types as contracts\",\n};\nconsole.log(lesson.title);",
      rust: "struct Lesson { id: u32, chapter_id: u8, title: &'static str }\nfn main() {\n    let lesson = Lesson { id: 12, chapter_id: 2, title: \"Types as contracts\" };\n    println!(\"{}\", lesson.title);\n}",
      sql: "CREATE TABLE lessons (\n  id integer PRIMARY KEY,\n  chapter_id integer NOT NULL,\n  title text NOT NULL\n);"
    }
  },
  {
    title: "Files and persistence",
    theme: "Keep state across sessions",
    summary: "Understand serialization, durable storage, migrations, and the boundary between local and remote state.",
    levels: ["Temporary and durable state", "Serialize a value", "Read structured data", "Write safely", "Validate stored data", "Handle storage failure", "Understand a migration", "Keep secrets off the client", "Sync without overwriting", "Design a persistence flow"],
    focus: "Assume stored data can be old, missing, or malformed.",
    hint: "Validate data after reading it. A previous version of your program may have stored a different shape.",
    check: "What should happen before using data loaded from storage?",
    choices: ["Validate that its structure and values match current expectations", "Assume it was written by the latest version", "Trust every field because it is in a database", "Replace missing fields with arbitrary values"],
    answer: 0,
    challenge: "Design a save/load flow that handles a missing record and an outdated record differently.",
    snippets: {
      python: "import json\nrecord = {\"level\": 8, \"done\": True}\nencoded = json.dumps(record)\nprint(json.loads(encoded)[\"level\"])",
      javascript: "const record = { level: 8, done: true };\nconst encoded = JSON.stringify(record);\nconst restored = JSON.parse(encoded);\nconsole.log(restored.level);",
      rust: "fn main() {\n    let level = 8;\n    let done = true;\n    println!(\"level={level}, done={done}\");\n}",
      sql: "CREATE TABLE learner_state (\n  user_id uuid PRIMARY KEY,\n  current_level integer NOT NULL DEFAULT 1,\n  updated_at timestamptz NOT NULL DEFAULT now()\n);"
    }
  },
  {
    title: "Algorithms and complexity",
    theme: "Reason about the work",
    summary: "Compare approaches, trace search and sorting, and reason about time and space growth.",
    levels: ["An algorithm is a recipe", "Linear search", "Binary search", "Sort by a rule", "Count operations", "Time complexity", "Space complexity", "Choose a trade-off", "Recognize edge cases", "Explain an algorithm"],
    focus: "Estimate how work grows as input grows, not just how fast one example feels.",
    hint: "Count the number of times the central operation runs for 10 and 100 items. Compare the pattern.",
    check: "When is binary search appropriate?",
    choices: ["When the data is ordered and the search can use that order", "When the data is unsorted and cannot be changed", "When every element must always be visited", "When there is no comparison rule"],
    answer: 0,
    challenge: "Compare a linear scan with a binary search on an ordered list. Explain their growth in plain language.",
    snippets: {
      python: "values = [2, 4, 6, 8, 10]\ntarget = 8\nfound = target in values\nprint(found)",
      javascript: "const values = [2, 4, 6, 8, 10];\nconst target = 8;\nconsole.log(values.includes(target));",
      rust: "fn main() {\n    let values = [2, 4, 6, 8, 10];\n    let found = values.contains(&8);\n    println!(\"{found}\");\n}",
      sql: "SELECT n FROM (VALUES (2),(4),(6),(8),(10)) AS ordered(n)\nWHERE n = 8;"
    }
  },
  {
    title: "Testing and reliability",
    theme: "Verify what matters",
    summary: "Build focused tests, choose useful cases, and make changes safely with repeatable checks.",
    levels: ["A test is a claim", "Arrange, act, assert", "Test a boundary", "Test an empty case", "Use representative data", "Avoid brittle tests", "Test failure paths", "Use a regression suite", "Read a test failure", "Design a verification plan"],
    focus: "A test should explain one behavior and fail for the right reason.",
    hint: "Name the behavior, choose a representative input, and assert one observable result.",
    check: "Which test set is more useful?",
    choices: ["A small set covering normal, boundary, and failure cases", "Many repeated tests of the same happy path", "Tests that only check internal variable names", "A test that always passes regardless of output"],
    answer: 0,
    challenge: "Write a verification plan for a function that accepts a non-negative count.",
    snippets: {
      python: "def is_valid_count(value):\n    return isinstance(value, int) and value >= 0\n\nassert is_valid_count(0)\nassert not is_valid_count(-1)",
      javascript: "function isValidCount(value) {\n  return Number.isInteger(value) && value >= 0;\n}\nconsole.assert(isValidCount(0));\nconsole.assert(!isValidCount(-1));",
      rust: "fn is_valid_count(value: i32) -> bool { value >= 0 }\nfn main() {\n    assert!(is_valid_count(0));\n    assert!(!is_valid_count(-1));\n}",
      sql: "SELECT value, value >= 0 AS is_valid\nFROM (VALUES (0), (-1), (12)) AS samples(value);"
    }
  },
  {
    title: "Security and performance",
    theme: "Respect boundaries and resources",
    summary: "Handle untrusted input, minimize exposed data, and optimize only after measuring.",
    levels: ["Trust boundaries", "Validate untrusted input", "Escape output correctly", "Keep secrets on the server", "Least privilege", "Avoid unnecessary work", "Measure a slow path", "Cache with a rule", "Protect user data", "Review a threat model"],
    focus: "Treat input, identity, and permissions as explicit boundaries.",
    hint: "Ask who controls the value, which component can read it, and what happens if the value is malformed.",
    check: "Where should a private server credential live?",
    choices: ["In a server-only secret store, never in browser code", "In a public JavaScript configuration file", "In a URL parameter", "In a comment inside the repository"],
    answer: 0,
    challenge: "Draw the trust boundary for a form that writes one user's progress to a database.",
    snippets: {
      python: "def display_name(raw):\n    value = raw.strip()\n    if not value or len(value) > 40:\n        raise ValueError(\"Invalid name\")\n    return value\n\nprint(display_name(\"  Mina  \"))",
      javascript: "function displayName(raw) {\n  const value = raw.trim();\n  if (!value || value.length > 40) throw new Error(\"Invalid name\");\n  return value;\n}\nconsole.log(displayName(\"  Mina  \"));",
      rust: "fn display_name(raw: &str) -> Result<&str, &str> {\n    let value = raw.trim();\n    if value.is_empty() || value.len() > 40 { return Err(\"Invalid name\"); }\n    Ok(value)\n}\nfn main() { println!(\"{:?}\", display_name(\"Mina\")); }",
      sql: "SELECT length(trim('Mina')) BETWEEN 1 AND 40 AS valid_name;"
    }
  },
  {
    title: "Build a complete project",
    theme: "Bring the ideas together",
    summary: "Plan, implement, verify, document, and improve a cohesive small application.",
    levels: ["Define a useful brief", "Map the user journey", "Choose a system shape", "Build the first vertical slice", "Connect persistent data", "Handle loading and failure", "Make it accessible", "Measure the experience", "Document the decisions", "Ship and review the capstone"],
    focus: "A finished project is a set of verified behaviors, not a pile of files.",
    hint: "Choose one complete user journey and make it work from input to visible result before expanding scope.",
    check: "What is the strongest way to begin a capstone project?",
    choices: ["Define one user journey and verify a thin end-to-end slice", "Build every screen before connecting behavior", "Add complexity before writing acceptance criteria", "Skip tests and documentation until the end"],
    answer: 0,
    challenge: "Write a one-page capstone brief with a user, an outcome, three acceptance checks, and one explicit non-goal.",
    snippets: {
      python: "def summarize_progress(completed, total):\n    if total <= 0:\n        return 0\n    return round(completed / total * 100)\n\nprint(summarize_progress(36, 150))",
      javascript: "function summarizeProgress(completed, total) {\n  if (total <= 0) return 0;\n  return Math.round((completed / total) * 100);\n}\nconsole.log(summarizeProgress(36, 150));",
      rust: "fn summarize_progress(completed: u32, total: u32) -> u32 {\n    if total == 0 { return 0; }\n    (completed * 100 + total / 2) / total\n}\nfn main() { println!(\"{}\", summarize_progress(36, 150)); }",
      sql: "SELECT ROUND(36.0 / NULLIF(150, 0) * 100, 0) AS progress_percent;"
    }
  }
];

export const CHAPTERS = CHAPTER_DATA.map((chapter, chapterIndex) => ({
  id: chapterIndex + 1,
  title: chapter.title,
  theme: chapter.theme,
  summary: chapter.summary,
  firstLevel: chapterIndex * 10 + 1,
  lastLevel: chapterIndex * 10 + 10,
  count: 10
}));

export const LESSONS = CHAPTER_DATA.flatMap((chapter, chapterIndex) => chapter.levels.map((title, levelIndex) => {
  const levelId = chapterIndex * 10 + levelIndex + 1;
  return {
    id: levelId,
    chapterId: chapterIndex + 1,
    chapterTitle: chapter.title,
    title,
    theme: chapter.theme,
    summary: chapter.summary,
    focus: chapter.focus,
    hint: `${chapter.hint} For this level, apply the idea specifically to “${title.toLowerCase()}” and check one boundary case.`,
    check: chapter.check,
    choices: chapter.choices,
    answer: chapter.answer,
    challenge: `${chapter.challenge} Keep the focus on: ${title.toLowerCase()}.`,
    exampleByLanguage: chapter.snippets,
    objective: `Use ${title.toLowerCase()} to make one part of a program easier to explain, test, or maintain.`,
    trace: [
      { label: "Input", detail: "Identify the value entering this step." },
      { label: "Operation", detail: "Describe one transformation without skipping intermediate state." },
      { label: "Output", detail: "Check the result against the expected behavior." }
    ]
  };
}));

export const BEGINNER_LESSONS = [
  { id: 1, title: "What code is", idea: "A program is a set of precise instructions that transforms input into an observable result.", task: "Describe one everyday task as three ordered instructions.", hint: "Use verbs. Each instruction should be small enough to verify.", example: "print(\"Hello, Strata\")", check: "What makes an instruction useful to a computer?", choices: ["It is precise and unambiguous", "It relies on an unstated guess", "It changes meaning each time"], answer: 0 },
  { id: 2, title: "Your first output", idea: "Output makes a program's result visible so you can compare it with an expectation.", task: "Change the greeting and predict the exact output.", hint: "Look at the text between the quotation marks.", example: "print(\"Hello, learner\")", check: "What does an output statement do?", choices: ["Displays or returns a result", "Deletes the program", "Creates a database"], answer: 0 },
  { id: 3, title: "Values", idea: "A value is a piece of information such as a number, a word, or a true/false fact.", task: "Classify 12, \"Strata\", and true by their data kind.", hint: "Ask whether each value represents a quantity, text, or a yes/no fact.", example: "count = 12\nname = \"Strata\"\nactive = True", check: "Which value is text?", choices: ["\"Strata\"", "12", "True"], answer: 0 },
  { id: 4, title: "Variables", idea: "A variable gives a readable name to a value so the program can use it later.", task: "Create a variable for a favorite programming language.", hint: "Choose a name that tells the next reader what the value means.", example: "language = \"Python\"\nprint(language)", check: "Why use a variable?", choices: ["To name and reuse a value", "To make values disappear", "To avoid all decisions"], answer: 0 },
  { id: 5, title: "Make a decision", idea: "A condition asks a true-or-false question and selects a path based on the answer.", task: "Describe what should happen for a score above and below a threshold.", hint: "Write the question first, then one outcome for true and one for false.", example: "score = 72\nif score >= 60:\n    print(\"ready\")", check: "A condition evaluates to what kind of result?", choices: ["True or false", "A paragraph", "A file"], answer: 0 },
  { id: 6, title: "Repeat a step", idea: "A loop repeats a clear operation while a count or condition allows it.", task: "Print three numbered practice steps.", hint: "Identify what changes between repetitions and when the loop should stop.", example: "for step in range(1, 4):\n    print(step)", check: "What prevents a counting loop from repeating forever?", choices: ["A stopping condition or finite range", "A longer variable name", "A second output statement"], answer: 0 },
  { id: 7, title: "Name a function", idea: "A function groups a small job behind a meaningful name.", task: "Design a greeting function that accepts a name.", hint: "The input is the name; the output is a greeting.", example: "def greet(name):\n    return f\"Hello, {name}\"\n\nprint(greet(\"Mina\"))", check: "What is a parameter?", choices: ["A named input a function can receive", "A screen color", "A database backup"], answer: 0 },
  { id: 8, title: "Keep a list", idea: "A list stores several related values in an ordered collection.", task: "Add one item and select the first item in a three-item list.", hint: "Many programming languages count the first position as index zero.", example: "topics = [\"values\", \"loops\", \"functions\"]\nprint(topics[0])", check: "What does an index identify?", choices: ["A position in a collection", "A password", "A function's return type"], answer: 0 },
  { id: 9, title: "Read an error", idea: "An error message is evidence about where an assumption stopped matching reality.", task: "Explain why asking for a missing list position can fail.", hint: "Compare the requested position with the list length.", example: "items = [\"a\", \"b\"]\nprint(items[1])", check: "What should you inspect first?", choices: ["The error message and the values near the failing line", "Every file in the project", "The font used by the editor"], answer: 0 },
  { id: 10, title: "Trace the steps", idea: "Tracing means following values through a program one operation at a time.", task: "Write the value of total after each addition in a short list.", hint: "Record the state before and after each operation.", example: "total = 0\nfor value in [2, 3, 4]:\n    total += value\nprint(total)", check: "What does a trace help you see?", choices: ["How program state changes over time", "Which file is largest", "How to skip a test"], answer: 0 },
  { id: 11, title: "Input and output", idea: "A useful program connects information it receives to a result it produces.", task: "Draw a simple input → transform → output flow.", hint: "Use a single example input and predict one output.", example: "def double(value):\n    return value * 2\n\nprint(double(5))", check: "What should connect input to output?", choices: ["A defined transformation", "An unrelated random step", "An untested assumption"], answer: 0 },
  { id: 12, title: "A tiny useful tool", idea: "A small finished program has a clear job, a predictable result, and at least one check.", task: "Build a tiny progress calculator and test zero and normal inputs.", hint: "Make the zero-total case explicit before dividing.", example: "completed = 3\ntotal = 5\npercent = completed / total * 100\nprint(round(percent))", check: "What makes a tiny project complete?", choices: ["A clear purpose and verified behavior", "The largest possible feature list", "An animation with no working logic"], answer: 0 }
];

export const SHOP_ITEMS = [
  { id: "concept-lens", name: "Concept lens", kind: "Learning tool", price: 90, description: "Unlock a second, deeper hint on each academy lesson.", effect: "extra-hints", glyph: "⌕" },
  { id: "trace-cards", name: "Trace cards", kind: "Reasoning tool", price: 120, description: "Reveal a guided input → operation → output trace for lesson examples.", effect: "trace-mode", glyph: "≋" },
  { id: "recall-deck", name: "Recall deck", kind: "Review tool", price: 145, description: "Review three recently completed concepts with quick recall checks.", effect: "recall", glyph: "▤" },
  { id: "quiet-workspace", name: "Quiet workspace", kind: "Workspace", price: 160, description: "Hide non-essential panels while you work through a lesson.", effect: "quiet-mode", glyph: "◌" },
  { id: "field-notes", name: "Field notes", kind: "Notebook", price: 180, description: "Unlock a synced concept journal attached to your learning profile.", effect: "journal", glyph: "✎" },
  { id: "chapter-atlas", name: "Chapter atlas", kind: "Navigation tool", price: 210, description: "Unlock a compact dependency map showing how chapter ideas connect.", effect: "atlas", glyph: "⌘" }
];


const BEGINNER_EXAMPLES = {
  python: [
    'print("Hello, Strata")',
    'print("Hello, learner")',
    'count = 12\nname = "Strata"\nactive = True\nprint(count, name, active)',
    'language = "Python"\nprint(language)',
    'score = 72\nif score >= 60:\n    print("ready")',
    'for step in range(1, 4):\n    print(step)',
    'def greet(name):\n    return f"Hello, {name}"\n\nprint(greet("Mina"))',
    'topics = ["values", "loops", "functions"]\nprint(topics[0])',
    'items = ["a", "b"]\nprint(items[1])',
    'total = 0\nfor value in [2, 3, 4]:\n    total += value\nprint(total)',
    'def double(value):\n    return value * 2\n\nprint(double(5))',
    'completed = 3\ntotal = 5\npercent = completed / total * 100\nprint(round(percent))'
  ],
  javascript: [
    'console.log("Hello, Strata");',
    'console.log("Hello, learner");',
    'const count = 12;\nconst name = "Strata";\nconst active = true;\nconsole.log(count, name, active);',
    'const language = "JavaScript";\nconsole.log(language);',
    'const score = 72;\nif (score >= 60) console.log("ready");',
    'for (let step = 1; step <= 3; step += 1) {\n  console.log(step);\n}',
    'function greet(name) {\n  return `Hello, ${name}`;\n}\nconsole.log(greet("Mina"));',
    'const topics = ["values", "loops", "functions"];\nconsole.log(topics[0]);',
    'const items = ["a", "b"];\nconsole.log(items[1]);',
    'let total = 0;\nfor (const value of [2, 3, 4]) total += value;\nconsole.log(total);',
    'function double(value) {\n  return value * 2;\n}\nconsole.log(double(5));',
    'const completed = 3;\nconst total = 5;\nconst percent = completed / total * 100;\nconsole.log(Math.round(percent));'
  ],
  rust: [
    'fn main() {\n    println!("Hello, Strata");\n}',
    'fn main() {\n    println!("Hello, learner");\n}',
    'fn main() {\n    let count = 12;\n    let name = "Strata";\n    let active = true;\n    println!("{count} {name} {active}");\n}',
    'fn main() {\n    let language = "Rust";\n    println!("{language}");\n}',
    'fn main() {\n    let score = 72;\n    if score >= 60 { println!("ready"); }\n}',
    'fn main() {\n    for step in 1..=3 { println!("{step}"); }\n}',
    'fn greet(name: &str) -> String { format!("Hello, {name}") }\nfn main() { println!("{}", greet("Mina")); }',
    'fn main() {\n    let topics = ["values", "loops", "functions"];\n    println!("{}", topics[0]);\n}',
    'fn main() {\n    let items = ["a", "b"];\n    println!("{}", items[1]);\n}',
    'fn main() {\n    let mut total = 0;\n    for value in [2, 3, 4] { total += value; }\n    println!("{total}");\n}',
    'fn double(value: i32) -> i32 { value * 2 }\nfn main() { println!("{}", double(5)); }',
    'fn main() {\n    let completed = 3.0;\n    let total = 5.0;\n    let percent = completed / total * 100.0;\n    println!("{percent}");\n}'
  ],
  sql: [
    "SELECT 'Hello, Strata' AS message;",
    "SELECT 'Hello, learner' AS message;",
    "SELECT 12 AS count, 'Strata' AS name, TRUE AS active;",
    "SELECT 'SQL' AS language;",
    "SELECT CASE WHEN 72 >= 60 THEN 'ready' ELSE 'practice' END AS result;",
    "WITH steps(n) AS (VALUES (1), (2), (3)) SELECT n FROM steps;",
    "SELECT 'Hello, ' || 'Mina' AS greeting;",
    "SELECT topic FROM (VALUES ('values'), ('loops'), ('functions')) AS items(topic) LIMIT 1;",
    "SELECT item FROM (VALUES ('a'), ('b')) AS items(item) OFFSET 1 LIMIT 1;",
    "SELECT SUM(value) AS total FROM (VALUES (2), (3), (4)) AS values_table(value);",
    "SELECT 5 * 2 AS doubled;",
    "SELECT ROUND(3.0 / NULLIF(5, 0) * 100) AS percent;"
  ]
};

export function getBeginnerSnippet(language, lesson) {
  const selected = TRACKS.some((track) => track.id === language) ? language : "javascript";
  return BEGINNER_EXAMPLES[selected]?.[Number(lesson.id) - 1] || lesson.example;
}

export function getLesson(id) {
  return LESSONS.find((lesson) => lesson.id === Number(id)) || null;
}

export function getBeginnerLesson(id) {
  return BEGINNER_LESSONS.find((lesson) => lesson.id === Number(id)) || null;
}

export function getSnippet(language, lesson) {
  const selected = TRACKS.some((track) => track.id === language) ? language : "javascript";
  return lesson.exampleByLanguage?.[selected] || lesson.example || lesson.exampleByLanguage?.javascript || "console.log(\"Start here\");";
}
