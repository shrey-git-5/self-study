import type { Lesson, Module } from "../api/learning";

/** Paths written by us for the public site, where they are labelled as examples. */
export interface Example {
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
    level: "basic",
    summary,
    requires,
    objectives: [],
    lessons: lessons.map(([lessonTitle, estimated_minutes, kind = "lesson"], position) => ({
      id: (index + 1) * 100 + position,
      title: lessonTitle,
      kind,
      description: "",
      estimated_minutes,
      completed: false,
    })),
  }));

export const EXAMPLES: [Example, ...Example[]] = [
  {
    subject: "SQL for work",
    goal: "Answer questions about sales with SQL",
    modules: modules([
      [
        "Tables and questions",
        "What a database holds, and how to ask it for rows.",
        [],
        [
          ["Rows, columns and keys", 30],
          ["Choose, filter and sort", 45],
          ["Answer ten simple questions", 40, "practice"],
        ],
      ],
      [
        "Totals and groups",
        "Turn thousands of rows into a few useful numbers.",
        [1],
        [
          ["Count, sum and average", 40],
          ["Group by month and city", 45],
          ["Build a monthly sales table", 45, "practice"],
        ],
      ],
      [
        "Joining tables",
        "Bring customers and orders together without counting anything twice.",
        [1],
        [
          ["Inner and left joins", 50],
          ["Why a join returns extra rows", 35],
          ["Find customers with no orders", 40, "practice"],
        ],
      ],
      [
        "Questions in steps",
        "Break a hard question into smaller ones.",
        [2, 3],
        [
          ["Subqueries and named steps", 50],
          ["Compare each month with the last", 45, "practice"],
        ],
      ],
      [
        "A report for your team",
        "Five questions from your own work, answered and explained.",
        [4],
        [["Write and check the report", 150, "project"]],
      ],
    ]),
  },
  {
    subject: "Home cooking",
    goal: "Cook a full Indian meal without a recipe",
    modules: modules([
      [
        "Heat, oil and spice",
        "Learn when spices are ready, and when they burn.",
        [],
        [
          ["Whole spices and ground spices", 25],
          ["Temper cumin and mustard seeds", 30, "practice"],
        ],
      ],
      [
        "Rice and dal",
        "The two dishes that everything else goes with.",
        [1],
        [
          ["Water, soaking and resting", 25],
          ["Make plain rice and a simple dal", 60, "practice"],
        ],
      ],
      [
        "The onion and tomato base",
        "One base for many gravies.",
        [1],
        [
          ["Browning onions slowly", 30],
          ["Know when the oil separates", 20],
          ["Cook one gravy, two ways", 75, "practice"],
        ],
      ],
      [
        "Taste and correct",
        "Fix a dish that is too salty, sour or flat.",
        [2, 3],
        [
          ["Salt, sour, sweet and heat", 30],
          ["Correct three small bowls", 40, "practice"],
        ],
      ],
      [
        "The full meal",
        "Dal, rice, a vegetable and a gravy, ready together.",
        [4],
        [["Plan it, cook it and serve it", 150, "project"]],
      ],
    ]),
  },
  {
    subject: "Organic chemistry",
    goal: "Predict the products of substitution reactions",
    modules: modules([
      [
        "Bonds and electrons",
        "See where electrons sit, and where they want to go.",
        [],
        [
          ["Polarity and electronegativity", 40],
          ["Curved arrows", 45],
          ["Draw fifteen arrows", 40, "practice"],
        ],
      ],
      [
        "Shapes of molecules",
        "Why left and right-handed molecules behave differently.",
        [1],
        [
          ["Tetrahedral carbon and chirality", 50],
          ["Build models and label them", 45, "practice"],
        ],
      ],
      [
        "One step or two",
        "How SN1 and SN2 reactions differ.",
        [1, 2],
        [
          ["The SN2 reaction", 45],
          ["The SN1 reaction", 45],
          ["Follow the stereochemistry", 50, "practice"],
        ],
      ],
      [
        "What decides the route",
        "Weigh the carbon, the nucleophile and the solvent.",
        [3],
        [
          ["Four factors to check", 50],
          ["Predict twenty products", 75, "practice"],
        ],
      ],
      ["Exam questions", "Past-paper style problems against the clock.", [4], [["Two timed sets", 90, "assessment"]]],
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
