import type { Lesson, Module } from "../api/learning";

/** Paths written by us for the public site, where they are labelled as examples. */
interface Example {
  subject: string;
  goal: string;
  modules: Module[];
}

type LessonDraft = [title: string, minutes: number, kind?: Lesson["kind"]];
type ModuleDraft = [title: string, summary: string, requires: number[], lessons: LessonDraft[]];

/** Modules are numbered from 1 in the order written. `requires` uses those numbers. */
const modules = (drafts: ModuleDraft[]): Module[] =>
  drafts.map(([title, summary, requires, lessons], index) => ({
    id: index + 1,
    title,
    summary,
    requires,
    objectives: [],
    lessons: lessons.map(([lessonTitle, estimated_minutes, kind = "lesson"], position) => ({
      id: (index + 1) * 100 + position,
      title: lessonTitle,
      kind,
      description: "",
      estimated_minutes,
    })),
  }));

export const EXAMPLES: [Example, ...Example[]] = [
  {
    subject: "SQL interview",
    goal: "Pass a SQL interview",
    modules: modules([
      [
        "Reading a table",
        "Pick columns, filter rows and sort the result.",
        [],
        [
          ["Select, where and order by", 40],
          ["Missing values and how they behave", 25],
          ["Ten questions about one table", 45, "practice"],
        ],
      ],
      [
        "Joining tables",
        "Combine tables and predict how many rows come back.",
        [1],
        [
          ["Inner and left joins", 45],
          ["Joins that multiply rows", 35],
          ["Customers who never ordered", 50, "practice"],
        ],
      ],
      [
        "Grouping and totals",
        "Count, sum and average by group, then filter the groups.",
        [1],
        [
          ["Group by and having", 40],
          ["Monthly sales report", 50, "practice"],
        ],
      ],
      [
        "Queries inside queries",
        "Break a hard question into named steps.",
        [2, 3],
        [
          ["Subqueries", 35],
          ["Common table expressions", 35],
          ["Second highest salary, three ways", 40, "practice"],
        ],
      ],
      [
        "Window functions",
        "Rank rows and compare each one with its neighbours.",
        [3],
        [
          ["Row number, rank and dense rank", 45],
          ["Running totals and lag", 45],
          ["Streaks and gaps", 60, "practice"],
        ],
      ],
      [
        "Mock interviews",
        "Answer aloud, against the clock.",
        [4, 5],
        [
          ["Explain your query out loud", 30],
          ["Two timed interviews", 120, "assessment"],
        ],
      ],
    ]),
  },
  {
    subject: "Python for spending",
    goal: "Analyse my spending with Python",
    modules: modules([
      [
        "First programs",
        "Run Python and store numbers and text.",
        [],
        [
          ["Install Python and run a file", 30],
          ["Variables and types", 45],
          ["A tip calculator", 40, "practice"],
        ],
      ],
      [
        "Decisions and loops",
        "Make a program choose, and repeat itself.",
        [1],
        [
          ["If, elif and else", 35],
          ["For loops over a list", 45],
          ["Sort expenses into categories", 60, "practice"],
        ],
      ],
      [
        "Working with files",
        "Read a bank export and clean it up.",
        [2],
        [
          ["Reading a CSV file", 40],
          ["Dates and amounts as text", 45],
        ],
      ],
      [
        "Tables with pandas",
        "Filter, group and total thousands of rows.",
        [3],
        [
          ["Data frames", 50],
          ["Group by month and category", 55],
          ["Charts", 40],
        ],
      ],
      [
        "Your spending report",
        "One script that turns an export into a report.",
        [4],
        [["Build the report", 180, "project"]],
      ],
    ]),
  },
  {
    subject: "Spoken Spanish",
    goal: "Hold a conversation in Spanish",
    modules: modules([
      [
        "Sounds and greetings",
        "Say names, hellos and goodbyes so they are understood.",
        [],
        [
          ["Vowels and stress", 30],
          ["Introduce yourself", 30],
          ["Record and compare", 25, "practice"],
        ],
      ],
      [
        "Everyday present tense",
        "Talk about what you do and like.",
        [1],
        [
          ["Regular verbs", 50],
          ["Ser and estar", 50],
          ["Describe your day", 45, "practice"],
        ],
      ],
      [
        "Asking and ordering",
        "Get through a cafe, a shop and a bus station.",
        [2],
        [
          ["Question words", 35],
          ["Numbers and prices", 35],
          ["Role play: order lunch", 40, "practice"],
        ],
      ],
      [
        "Talking about the past",
        "Tell a short story about last weekend.",
        [2],
        [
          ["Common past forms", 60],
          ["Tell a story in five sentences", 50, "practice"],
        ],
      ],
      [
        "Ten-minute conversations",
        "Keep going when you do not know a word.",
        [3, 4],
        [
          ["Phrases that buy you time", 30],
          ["Three conversations with a partner", 90, "project"],
        ],
      ],
    ]),
  },
];
