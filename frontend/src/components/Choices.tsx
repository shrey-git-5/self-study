import { useId } from "react";

import { Icon, type IconName } from "./Icon";

interface Props<T extends string> {
  legend: string;
  /** Leaves the legend to screen readers, where the page heading already asks the question. */
  hideLegend?: boolean;
  options: Record<T, { label: string; icon?: IconName }>;
  value: T | "";
  onChange: (value: T) => void;
  columns: string;
}

/** One choice from a few, as cards around native radio buttons. */
export function Choices<T extends string>({
  legend,
  hideLegend = false,
  options,
  value,
  onChange,
  columns,
}: Props<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLegend ? "sr-only" : "mb-3 text-lg font-semibold"}>{legend}</legend>
      <div className={`grid gap-3 sm:gap-4 ${columns}`}>
        {(Object.entries(options) as [T, { label: string; icon?: IconName }][]).map(
          ([key, { label, icon }]) => (
            <label
              key={key}
              className={`group flex cursor-pointer items-center gap-3 rounded-control border border-control/60 bg-card px-4 font-medium transition-colors hover:border-accent has-checked:border-accent has-checked:bg-sage has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-amber-ink ${icon ? "min-h-16 py-3 sm:min-h-21" : "min-h-13"}`}
            >
              <input
                type="radio"
                name={name}
                value={key}
                required
                checked={value === key}
                onChange={() => onChange(key)}
                className={icon ? "sr-only" : "size-4.5 shrink-0 accent-accent"}
              />
              {icon && <Icon name={icon} className="size-7 text-accent" />}
              <span className="min-w-0 leading-snug">{label}</span>
              {icon && (
                <span className="invisible ml-auto grid size-6 shrink-0 place-items-center rounded-full bg-accent text-white group-has-checked:visible">
                  <Icon name="check" className="size-4" />
                </span>
              )}
            </label>
          ),
        )}
      </div>
    </fieldset>
  );
}
