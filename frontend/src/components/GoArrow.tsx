import { Icon, type IconName } from "./Icon";

/** The round arrow at the end of a card or row that opens something. */
export function GoArrow({ done = false }: { done?: boolean }) {
  const name: IconName = done ? "check" : "arrow";
  return (
    <span
      className={`grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors ${
        done
          ? "border-accent bg-accent text-white"
          : "border-amber-ink text-amber-ink group-hover:bg-amber-ink group-hover:text-white"
      }`}
    >
      <Icon name={name} className="size-4.5" />
    </span>
  );
}
