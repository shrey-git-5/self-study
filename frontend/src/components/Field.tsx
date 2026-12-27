import { type ComponentProps, useId, useState } from "react";

interface Props extends ComponentProps<"input"> {
  label: string;
  hint?: string;
  error?: string;
}

export function Field({ label, hint, error, type, className = "", ...props }: Props) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");

  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {isPassword && (
          <button
            type="button"
            aria-pressed={revealed}
            onClick={() => setRevealed(!revealed)}
            className="text-sm text-accent hover:text-accent-strong"
          >
            {revealed ? "Hide" : "Show"} password
          </button>
        )}
      </div>
      <input
        {...props}
        id={id}
        type={isPassword && revealed ? "text" : type}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`min-h-11 w-full rounded-control border border-control bg-white px-3 aria-invalid:border-danger ${className}`}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
