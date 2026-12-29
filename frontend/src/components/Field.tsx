import { type ComponentProps, type ReactNode, useId, useState } from "react";

interface Shared {
  label: string;
  hint?: string;
  error?: string;
}

const CONTROL =
  "min-h-11 w-full rounded-control border border-control bg-card px-3.5 aria-invalid:border-danger";

interface ControlProps {
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
}

/** The label, hint and error around any form control. */
function Labelled({
  label,
  hint,
  error,
  action,
  children,
}: Shared & { action?: ReactNode; children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {action}
      </div>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-base text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-base text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  type,
  className = "",
  ...props
}: Shared & ComponentProps<"input">) {
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const reveal = isPassword && (
    <button
      type="button"
      aria-pressed={revealed}
      onClick={() => setRevealed(!revealed)}
      className="text-base text-accent hover:text-accent-strong"
    >
      {revealed ? "Hide" : "Show"} password
    </button>
  );
  return (
    <Labelled label={label} hint={hint} error={error} action={reveal}>
      {(control) => (
        <input
          {...props}
          {...control}
          type={isPassword && revealed ? "text" : type}
          className={`${CONTROL} ${className}`}
        />
      )}
    </Labelled>
  );
}

export function TextArea({ label, hint, error, ...props }: Shared & ComponentProps<"textarea">) {
  return (
    <Labelled label={label} hint={hint} error={error}>
      {(control) => <textarea rows={3} {...props} {...control} className={`${CONTROL} py-2`} />}
    </Labelled>
  );
}

interface SelectProps<T extends string> extends Shared {
  options: Record<T, string>;
  value: T | "";
  onSelect: (value: T) => void;
  /** Shown until something is chosen. */
  placeholder?: string;
}

export function Select<T extends string>({
  label,
  hint,
  error,
  options,
  value,
  onSelect,
  placeholder,
}: SelectProps<T>) {
  return (
    <Labelled label={label} hint={hint} error={error}>
      {(control) => (
        <select
          {...control}
          required
          value={value}
          onChange={(event) => onSelect(event.target.value as T)}
          className={CONTROL}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {(Object.entries(options) as [T, string][]).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Labelled>
  );
}
