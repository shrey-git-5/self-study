import type { LearnerProfile } from "../api/learning";
import { type Choice, Choices } from "../components/Choices";
import { Field } from "../components/Field";
import business from "../art/people/business.webp";
import homemaker from "../art/people/homemaker.webp";
import independent from "../art/people/independent.webp";
import jobSeeker from "../art/people/job-seeker.webp";
import other from "../art/people/other.webp";
import professional from "../art/people/professional.webp";
import retired from "../art/people/retired.webp";
import student from "../art/people/student.webp";

type Stage = Exclude<LearnerProfile["stage"], "">;

const STAGES: Record<Stage, Choice> = {
  student: { label: "College student", picture: student },
  professional: { label: "Working professional", picture: professional },
  business: { label: "Business owner or freelancer", picture: business },
  job_seeker: { label: "Looking for work", picture: jobSeeker },
  homemaker: { label: "Homemaker", picture: homemaker },
  retired: { label: "Retired", picture: retired },
  independent: { label: "Learning for myself", picture: independent },
  other: { label: "Other", picture: other },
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
        columns="grid-cols-2 md:grid-cols-4"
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
