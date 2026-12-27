const CLOTHS = [
  // First, so that it never lies directly on the desk, which has the same colour as the third.
  { cover: "bg-vermilion text-white", rule: "border-white/50" },
  { cover: "bg-teal text-white", rule: "border-white/50" },
  { cover: "bg-accent text-white", rule: "border-white/50" },
  { cover: "bg-blush text-ink", rule: "border-ink/40" },
  { cover: "bg-paper text-ink", rule: "border-ink/40" },
] as const;

/** The colours a module keeps wherever it is shown, by its place in the path. */
export const cloth = (index: number) => CLOTHS[index % CLOTHS.length] ?? CLOTHS[0];
