import type { IconName } from "../components/Icon";

/** Broad areas of study. They help people browse and never limit what can be studied. */
export const AREAS = {
  arts: { label: "Arts & humanities", icon: "book", topics: "Political science, history, poetry" },
  science: { label: "Science & mathematics", icon: "flask", topics: "Organic chemistry, calculus" },
  engineering: { label: "Engineering & technology", icon: "gear", topics: "Textile testing, circuits" },
  design: { label: "Design & architecture", icon: "column", topics: "Floor plans, colour, typography" },
  business: { label: "Business & economics", icon: "coins", topics: "Accounting, microeconomics" },
  health: { label: "Health & life sciences", icon: "sprout", topics: "Anatomy, nutrition, ecology" },
  languages: { label: "Languages & communication", icon: "chat", topics: "Spanish, English grammar" },
  other: { label: "Something else", icon: "dots", topics: "Pottery, cooking, chess" },
} as const satisfies Record<string, { label: string; icon: IconName; topics: string }>;
