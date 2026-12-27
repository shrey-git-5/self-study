import type { LearnerProfile } from "../api/learning";
import { Choices } from "../components/Choices";
import { Field } from "../components/Field";
import type { IconName } from "../components/Icon";

type Stage = Exclude<LearnerProfile["stage"], "">;

const STAGES: Record<Stage, { label: string; icon: IconName }> = {
  student: { label: "College or university student", icon: "cap" },
  graduate: { label: "Recent graduate", icon: "ribbon" },
  professional: { label: "Working professional", icon: "bag" },
  independent: { label: "Independent learner", icon: "book" },
  other: { label: "Other", icon: "dots" },
};

const BACKGROUND: Partial<Record<Stage, string>> = {
  student: "What is your course? (optional)",
  graduate: "What did you study? (optional)",
  professional: "What is your work? (optional)",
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
        legend="Where are you in your learning journey?"
        hideLegend
        options={STAGES}
        value={stage}
        // A course is not a job title, so the words go when the choice changes.
        onChange={(next) => onChange({ stage: next, background: "" })}
        columns="sm:grid-cols-2 xl:grid-cols-3"
      />
      {label && (
        <div className="max-w-xl">
          <Field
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
