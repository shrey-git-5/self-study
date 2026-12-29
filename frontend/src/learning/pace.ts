const USUAL = [15, 30, 60];

/** The usual choices, plus the learner's own number if it is a different one. */
export function paceOptions(current: number | null): Record<string, { label: string }> {
  const minutes = new Set(current === null ? USUAL : [...USUAL, current]);
  const options = [...minutes]
    .sort((a, b) => a - b)
    .map((value) => [String(value), { label: `${value} min a day` }]);
  return Object.fromEntries([...options, ["flexible", { label: "Flexible" }]]);
}
