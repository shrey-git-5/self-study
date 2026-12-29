import academic from "../art/subjects/academic.webp";
import business from "../art/subjects/business.webp";
import cooking from "../art/subjects/cooking.webp";
import data from "../art/subjects/data.webp";
import design from "../art/subjects/design.webp";
import health from "../art/subjects/health.webp";
import hobbies from "../art/subjects/hobbies.webp";
import languages from "../art/subjects/languages.webp";
import money from "../art/subjects/money.webp";
import technology from "../art/subjects/technology.webp";
import library from "../art/scenes/library.webp";

/**
 * Categories to browse by, each with a few examples. They never limit what can be learned:
 * anything typed is accepted, and "other" stands for what fits nowhere here.
 */
export const AREAS = {
  technology: {
    label: "Technology and AI",
    picture: technology,
    question: "Which part of technology?",
    topics: ["Build a website", "Backend development", "AI engineering", "AI agents", "Microsoft Copilot", "Google Antigravity", "Cyber security"],
  },
  data: {
    label: "Data and analytics",
    picture: data,
    question: "Which part of data?",
    topics: ["Data analytics", "Excel", "SQL", "Power BI", "Python for data", "Business analysis", "Statistics"],
  },
  money: {
    label: "Money and markets",
    picture: money,
    question: "Which part of money?",
    topics: ["Stock market basics", "Intraday trading", "Mutual funds", "Personal finance", "Income tax", "Accounting", "Insurance"],
  },
  business: {
    label: "Business and work skills",
    picture: business,
    question: "Which work skill?",
    topics: ["Marketing", "Sales", "Project management", "Public speaking", "Starting a business", "Managing people", "Negotiation"],
  },
  design: {
    label: "Design and creative",
    picture: design,
    question: "What would you like to create?",
    topics: ["Graphic design", "Video editing", "Photography", "Interior design", "Music", "UX design", "Creative writing"],
  },
  cooking: {
    label: "Cooking and home",
    picture: cooking,
    question: "What would you like to make or do?",
    topics: ["Everyday Indian cooking", "Baking", "Sourdough bread", "South Indian breakfast", "Meal planning", "Gardening", "Home repair"],
  },
  languages: {
    label: "Languages",
    picture: languages,
    question: "Which language?",
    topics: ["Spoken English", "Hindi", "Spanish", "French", "German", "Japanese", "Sanskrit"],
  },
  academic: {
    label: "Academic subjects",
    picture: academic,
    question: "Which subject?",
    topics: ["Mathematics", "Physics", "Chemistry", "Biology", "History", "Political science", "Law"],
  },
  health: {
    label: "Health and fitness",
    picture: health,
    question: "Which part of health?",
    topics: ["Yoga", "Strength training", "Nutrition", "First aid", "Running", "Meditation", "Human anatomy"],
  },
  hobbies: {
    label: "Hobbies and everyday life",
    picture: hobbies,
    question: "Which hobby or skill?",
    topics: ["Chess", "Drawing", "Guitar", "Travel planning", "Driving theory", "Knitting", "Birdwatching"],
  },
};

export type Category = keyof typeof AREAS;
export type Area = Category | "other";
export const CATEGORIES = Object.keys(AREAS) as Category[];

export const pictureOf = (area: Area) => (area === "other" ? library : AREAS[area].picture);

const words = (text: string) => ` ${text.toLowerCase().split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean).join(" ")} `;

/**
 * The category of a topic, for its picture. It is known when the topic holds a listed one, such as
 * "SQL for beginners", or is part of one, such as "trading". Other words belong to none.
 */
export function areaOf(topic: string): Area {
  const typed = words(topic);
  if (!typed.trim()) return "other";
  const matches = (name: string) => words(name).includes(typed) || typed.includes(words(name));
  return CATEGORIES.find((key) => AREAS[key].topics.some(matches)) ?? "other";
}

/** Listed topics containing the text, those starting with it first. */
export function search(text: string): string[] {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return [];
  const position = (name: string) => name.toLowerCase().indexOf(wanted);
  return CATEGORIES.flatMap((key) => AREAS[key].topics)
    .filter((name) => position(name) >= 0)
    .sort((a, b) => Number(position(a) > 0) - Number(position(b) > 0))
    .slice(0, 5);
}
