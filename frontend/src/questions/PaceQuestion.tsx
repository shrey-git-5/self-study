import { LANGUAGES, LEVELS, type Preferences, STYLES, today } from "../api/learning";
import { Choices } from "../components/Choices";
import { Field, Select } from "../components/Field";
import { paceOptions } from "../learning/pace";

export interface Pace extends Preferences {
  level: keyof typeof LEVELS | "";
  target_date: string;
}

interface Props {
  topic: string;
  pace: Pace;
  onChange: (pace: Pace) => void;
  dateError?: string;
}

const LEVEL_OPTIONS = {
  new: { label: LEVELS.new },
  some: { label: LEVELS.some },
  confident: { label: LEVELS.confident },
};

export function PaceQuestion({ topic, pace, onChange, dateError }: Props) {
  return (
    <>
      <Choices
        legend={`How familiar are you with ${topic}?`}
        options={LEVEL_OPTIONS}
        value={pace.level}
        onChange={(level) => onChange({ ...pace, level })}
        columns="sm:grid-cols-3"
      />
      <div>
        <Choices
          legend="How much time can you study?"
          options={paceOptions(pace.daily_minutes)}
          value={String(pace.daily_minutes ?? "flexible")}
          onChange={(value) =>
            onChange({ ...pace, daily_minutes: value === "flexible" ? null : Number(value) })
          }
          columns="grid-cols-2 xl:grid-cols-4"
        />
        <p className="mt-3 text-muted">You can always change this later.</p>
      </div>
      <details>
        <summary className="font-semibold text-accent">Language, style and finish date</summary>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          <Select
            label="Language"
            options={LANGUAGES}
            value={pace.language}
            onSelect={(language) => onChange({ ...pace, language })}
          />
          <Select
            label="How you like to learn"
            options={STYLES}
            value={pace.style}
            onSelect={(style) => onChange({ ...pace, style })}
          />
          <Field
            label="Finish by (optional)"
            type="date"
            min={today()}
            value={pace.target_date}
            error={dateError}
            onChange={(event) => onChange({ ...pace, target_date: event.target.value })}
          />
        </div>
      </details>
    </>
  );
}
