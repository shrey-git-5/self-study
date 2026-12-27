const TINTS = ["bg-sage", "bg-honey", "bg-dew", "bg-clay"] as const;

/** The colour a module keeps wherever it is shown, by its place in the path. */
export const tint = (index: number) => TINTS[index % TINTS.length] ?? TINTS[0];
