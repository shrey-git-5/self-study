import { tint } from "./tints";

/** A module's number, in the module's colour. */
export function Step({ index }: { index: number }) {
  return (
    <span
      className={`grid size-11 shrink-0 place-items-center rounded-control font-display text-xl font-semibold ${tint(index)}`}
    >
      {index + 1}
    </span>
  );
}
