import type { AREAS } from "./areas";

export type Area = keyof typeof AREAS;
export interface Topic {
  name: string;
  area: Area;
}

/** Suggestions only. Anything the learner types is accepted. */
const SUBJECTS: Record<Exclude<Area, "other">, string[]> = {
  arts: ["Political science", "Modern Indian history", "World history", "Philosophy", "Sociology", "Psychology", "English literature", "Art history", "Archaeology", "Ethics", "Music theory", "UPSC General Studies"],
  science: ["Organic chemistry", "Calculus", "Linear algebra", "Statistics", "Probability", "Classical mechanics", "Quantum mechanics", "Physical chemistry", "Astronomy", "Geology", "Discrete mathematics", "IIT JAM"],
  engineering: ["Python programming", "Data structures and algorithms", "SQL and databases", "Machine learning", "Circuit analysis", "Thermodynamics", "Fluid mechanics", "Structural analysis", "Textile technology", "Control systems", "Surveying", "GATE"],
  design: ["Architectural drawing", "Interior design", "Typography", "Colour theory", "Graphic design", "User experience design", "Fashion design", "Product design", "Landscape architecture", "Building materials", "Urban planning", "Photography"],
  business: ["Financial accounting", "Microeconomics", "Macroeconomics", "Corporate finance", "Marketing", "Business law", "Income tax", "Operations management", "Human resource management", "Spreadsheet modelling", "Entrepreneurship", "CAT"],
  health: ["Human anatomy", "Physiology", "Pharmacology", "Microbiology", "Genetics", "Nutrition", "Ecology", "Biochemistry", "Public health", "Nursing care", "Botany", "First aid"],
  languages: ["Spoken English", "Academic writing", "Spanish", "French", "German", "Japanese", "Hindi", "Sanskrit", "Public speaking", "Linguistics", "Journalism", "IELTS"],
};

const ALL: Topic[] = Object.entries(SUBJECTS).flatMap(([area, names]) =>
  names.map((name) => ({ name, area: area as Area })),
);

export const isSame = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const inArea = (area: Area) => ALL.filter((topic) => topic.area === area);

/** Subjects containing the text, those starting with it first. */
export function search(text: string): Topic[] {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return [];
  const position = ({ name }: Topic) => name.toLowerCase().indexOf(wanted);
  return ALL.filter((topic) => position(topic) >= 0)
    .sort((a, b) => Number(position(a) > 0) - Number(position(b) > 0))
    .slice(0, 5);
}

/** The listed subject of that name, or the learner's own words as a topic. */
export function toTopic(text: string, area: Area): Topic {
  return ALL.find(({ name }) => isSame(name, text)) ?? { name: text.trim(), area };
}
