import { useId } from "react";

import { search } from "../learning/areas";
import { Icon } from "./Icon";

interface Props {
  label: string;
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
  error?: string;
}

/** A box for anything a person wants to learn, with listed topics that match. */
export function TopicSearch({ label, placeholder, value, onChange, error }: Props) {
  const id = useId();
  const suggestions = search(value).filter((name) => name !== value);
  return (
    <div className="grid gap-3">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <Icon name="search" className="absolute top-1/2 left-4 size-5.5 -translate-y-1/2 text-muted" />
        <input
          id={id}
          type="text"
          autoComplete="off"
          maxLength={200}
          placeholder={placeholder}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-14 w-full rounded-control border border-control bg-card pr-4 pl-13 text-lg aria-invalid:border-danger"
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-danger">
          {error}
        </p>
      )}
      {suggestions.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Suggestions">
          {suggestions.map((name) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => onChange(name)}
                className="min-h-11 rounded-control border border-line bg-card px-3 hover:border-accent"
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
