import { LANGUAGES, LEVELS, type Preferences, type Purpose, STYLES, today } from "../api/learning";
import { Choices } from "../components/Choices";
import { Field, Select, TextArea } from "../components/Field";
import { paceOptions } from "../learning/pace";

export interface Pace extends Preferences {
  level: keyof typeof LEVELS | "";
  target_date: string;
  details: string;
}

interface Props {
  topic: string;
  purpose: Purpose;
  pace: Pace;
  onChange: (pace: Pace) => void;
  errors: { target_date?: string; details?: string };
}

const DETAILS: Record<Purpose, { label: string; hint?: string }> = {
  today: { label: "Anything to know before planning it? (optional)", hint: "What you have, or what must be left out." },
  work: { label: "What should you be able to do at the end? (optional)" },
  subject: { label: "Is there one part you care about most? (optional)" },
  exam: {
    label: "Which exam, and what does it cover? (optional)",
    hint: "Name it, and list the units you need if you know them.",
  },
  explore: { label: "What made you curious? (optional)" },
};

const LEVEL_OPTIONS = {
  new: { label: LEVELS.new },
  some: { label: LEVELS.some },
  confident: { label: LEVELS.confident },
};

export function PaceQuestion({ topic, purpose, pace, onChange, errors }: Props) {
  const onlyToday = purpose === "today";
  return (
    <>
      <Choices
        legend={`How much do you know already about ${topic}?`}
        options={LEVEL_OPTIONS}
        value={pace.level}
        onChange={(level) => onChange({ ...pace, level })}
        columns="sm:grid-cols-3"
      />
      {/* One lesson for today needs no daily time and no finish date. */}
      {!onlyToday && (
        <div>
          <Choices
            legend="How much time do you have?"
            options={paceOptions(pace.daily_minutes)}
            value={String(pace.daily_minutes ?? "flexible")}
            onChange={(value) =>
              onChange({ ...pace, daily_minutes: value === "flexible" ? null : Number(value) })
            }
            columns="grid-cols-2 xl:grid-cols-4"
          />
          <p className="mt-3 text-muted">You can always change this later.</p>
        </div>
      )}
      <TextArea
        {...DETAILS[purpose]}
        rows={2}
        maxLength={1000}
        value={pace.details}
        error={errors.details}
        onChange={(event) => onChange({ ...pace, details: event.target.value })}
      />
      <details>
        <summary className="font-semibold text-accent">
          {onlyToday ? "Language and style" : "Language, style and finish date"}
        </summary>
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
          {!onlyToday && (
            <Field
              label="Finish by (optional)"
              type="date"
              min={today()}
              value={pace.target_date}
              error={errors.target_date}
              onChange={(event) => onChange({ ...pace, target_date: event.target.value })}
            />
          )}
        </div>
      </details>
    </>
  );
}
