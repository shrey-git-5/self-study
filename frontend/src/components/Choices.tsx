import { useId } from "react";

import { Icon, type IconName } from "./Icon";

export interface Choice {
  label: string;
  detail?: string;
  icon?: IconName;
  picture?: string;
}

interface Props<T extends string> {
  legend: string;
  /** Leaves the legend to screen readers, where the page heading already asks the question. */
  hideLegend?: boolean;
  options: Record<T, Choice>;
  value: T | "";
  onChange: (value: T) => void;
  columns: string;
  /** Where another answer on the page can stand in for this one. */
  optional?: boolean;
  /** Lets the chosen picture move to its place on the next page. */
  pictureName?: string;
}

const CARD =
  "group relative cursor-pointer border border-control/60 bg-card font-medium transition-[background-color,border-color,translate,box-shadow] duration-200 hover:border-accent has-checked:border-accent has-checked:bg-sage has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-amber-ink";

function Tick({ className }: { className: string }) {
  return (
    <span
      className={`grid size-6 shrink-0 scale-50 place-items-center rounded-full bg-accent text-white opacity-0 transition-[scale,opacity] duration-200 group-has-checked:scale-100 group-has-checked:opacity-100 ${className}`}
    >
      <Icon name="check" className="size-4" />
    </span>
  );
}

/** One choice from a few, as cards around native radio buttons. */
export function Choices<T extends string>({
  legend,
  hideLegend = false,
  options,
  value,
  onChange,
  columns,
  optional = false,
  pictureName,
}: Props<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLegend ? "sr-only" : "mb-3 text-lg font-semibold"}>{legend}</legend>
      <div className={`grid gap-3 sm:gap-4 ${columns}`}>
        {(Object.entries(options) as [T, Choice][]).map(([key, { label, detail, icon, picture }]) => {
          const input = (
            <input
              type="radio"
              name={name}
              value={key}
              required={!optional}
              checked={value === key}
              onChange={() => onChange(key)}
              className={icon || picture ? "sr-only" : "size-4.5 shrink-0 accent-accent"}
            />
          );
          if (picture) {
            return (
              <label
                key={key}
                className={`${CARD} flex flex-col overflow-hidden rounded-panel hover:-translate-y-1 hover:shadow-[0_12px_28px_rgb(37_54_43/0.12)]`}
              >
                {input}
                <span className="block overflow-hidden bg-picture">
                  <img
                    src={picture}
                    alt=""
                    className="aspect-4/3 w-full object-cover transition-[scale] duration-500 group-hover:scale-106"
                    style={value === key ? { viewTransitionName: pictureName } : undefined}
                  />
                </span>
                <span className="px-3 py-2.5 leading-snug">{label}</span>
                <Tick className="absolute top-2.5 right-2.5" />
              </label>
            );
          }
          return (
            <label
              key={key}
              className={`${CARD} flex items-center gap-3 rounded-control px-4 ${icon ? "min-h-16 py-3" : "min-h-13"}`}
            >
              {input}
              {icon && <Icon name={icon} className="size-7 text-accent" />}
              <span className="min-w-0 leading-snug">
                {label}
                {detail && <span className="block font-normal text-muted">{detail}</span>}
              </span>
              {icon && <Tick className="ml-auto" />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
