import type { LearnerProfile } from "../api/learning";
import { type Choice, Choices } from "../components/Choices";
import { Field } from "../components/Field";

type Stage = Exclude<LearnerProfile["stage"], "">;

const STAGES: Record<Stage, Choice> = {
  student: { label: "College student", icon: "cap" },
  professional: { label: "Working professional", icon: "bag" },
  business: { label: "Business owner or freelancer", icon: "shop" },
  job_seeker: { label: "Looking for work", icon: "search" },
  homemaker: { label: "Homemaker", icon: "home" },
  retired: { label: "Retired", icon: "cup" },
  independent: { label: "Learning for myself", icon: "sprout" },
  other: { label: "Other", icon: "dots" },
};

const BACKGROUND: Partial<Record<Stage, string>> = {
  student: "What is your course? (optional)",
  professional: "What is your work? (optional)",
  business: "What is your business? (optional)",
  job_seeker: "What kind of work are you looking for? (optional)",
  other: "Describe it in a few words",
};

interface Props {
  stage: LearnerProfile["stage"];
  background: string;
  error?: string;
  onChange: (answer: Pick<LearnerProfile, "stage" | "background">) => void;
}

export function StageQuestion({ stage, background, error, onChange }: Props) {
  const label = stage && BACKGROUND[stage];
  return (
    <>
      <Choices
        legend="What describes you best?"
        hideLegend
        options={STAGES}
        value={stage}
        // A course is not a job title, so the words go when the choice changes.
        onChange={(next) => onChange({ stage: next, background: "" })}
        columns="sm:grid-cols-2"
      />
      {label && (
        <div className="max-w-xl animate-rise">
          <Field
            key={stage}
            label={label}
            type="text"
            maxLength={150}
            required={stage === "other"}
            value={background}
            error={error}
            onChange={(event) => onChange({ stage, background: event.target.value })}
          />
        </div>
      )}
    </>
  );
}
