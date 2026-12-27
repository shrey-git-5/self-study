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
    subject: "Architecture",
    goal: "Read and draw a floor plan",
    modules: modules([
      [
        "How a plan is drawn",
        "What a plan shows, what it leaves out and how scale works.",
        [],
        [
          ["Walls, doors and windows as symbols", 35],
          ["Scale and dimensions", 40],
          ["Measure one room at home", 45, "practice"],
        ],
      ],
      [
        "How people move through it",
        "Follow the routes, and see which rooms are public or private.",
        [1],
        [
          ["Circulation and thresholds", 40],
          ["Trace the routes in three houses", 50, "practice"],
        ],
      ],
      [
        "Structure and materials",
        "Tell which walls hold the building up, and what they are made of.",
        [1],
        [
          ["Load-bearing walls and frames", 45],
          ["Brick, stone, timber and concrete", 45],
        ],
      ],
      [
        "Light and climate",
        "Why a room faces the way it does.",
        [2],
        [
          ["Sun, wind and orientation", 40],
          ["Compare a courtyard house with a flat", 45, "practice"],
        ],
      ],
      [
        "Draw your own plan",
        "Plan a small home on a real plot, then explain each choice.",
        [3, 4],
        [["A home of 60 square metres", 180, "project"]],
      ],
    ]),
  },
  {
    subject: "Political science",
    goal: "Compare how India and the United States share power",
    modules: modules([
      [
        "What federalism means",
        "Why some countries divide power between levels of government.",
        [],
        [
          ["Unitary and federal states", 40],
          ["Reading: how to read a constitution", 45],
        ],
      ],
      [
        "India's division of powers",
        "The three lists, the states and the role of the centre.",
        [1],
        [
          ["Union, State and Concurrent Lists", 50],
          ["Governors and President's rule", 45],
          ["Who decides? Sort twelve policies", 40, "practice"],
        ],
      ],
      [
        "Power in the United States",
        "Listed powers, reserved powers and the courts.",
        [1],
        [
          ["Congress and the states", 45],
          ["How the Supreme Court settles disputes", 45],
        ],
      ],
      [
        "Comparing the two",
        "Build an argument instead of a list of differences.",
        [2, 3],
        [
          ["Choosing points of comparison", 35],
          ["Outline a comparative answer", 60, "practice"],
        ],
      ],
      [
        "Write it",
        "One timed essay, marked against your own outline.",
        [4],
        [["Essay under exam conditions", 90, "assessment"]],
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
