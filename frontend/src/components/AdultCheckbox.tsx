import { useId } from "react";

interface Props {
  checked: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
}

export function AdultCheckbox({ checked, error, onChange }: Props) {
  const id = useId();
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
        <input
          type="checkbox"
          required
          checked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? id : undefined}
          onChange={(event) => onChange(event.target.checked)}
          className="size-5 shrink-0 accent-accent"
        />
        I am 18 or older
      </label>
      {error && (
        <p id={id} className="text-base text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
