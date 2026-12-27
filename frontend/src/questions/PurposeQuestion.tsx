import type { Purpose } from "../api/learning";
import { Choices } from "../components/Choices";
import { TextArea } from "../components/Field";
import type { IconName } from "../components/Icon";

const PURPOSES: Record<Purpose, { label: string; icon: IconName }> = {
  understand: { label: "Understand a subject", icon: "book" },
  exam: { label: "Prepare for an exam", icon: "cap" },
  assignment: { label: "Complete an assignment", icon: "page" },
  skill: { label: "Develop a professional skill", icon: "bag" },
  interest: { label: "Explore a personal interest", icon: "sprout" },
  other: { label: "Other", icon: "dots" },
};

const DETAILS: Record<Purpose, { label: string; hint?: string }> = {
  understand: { label: "Is it for a course, or one part of the subject? (optional)" },
  exam: {
    label: "Which exam, and what does it cover? (optional)",
    hint: "Name it, and list the units you need if you know them.",
  },
  assignment: {
    label: "What does the assignment ask for? (optional)",
    hint: "The path teaches what you need to do it yourself. It does not write the answer.",
  },
  skill: { label: "What should you be able to do at the end? (optional)" },
  interest: { label: "What draws you to it? (optional)" },
  other: { label: "What would you like to achieve?" },
};

interface Props {
  purpose: Purpose | "";
  details: string;
  error?: string;
  onChange: (answer: { purpose: Purpose; details: string }) => void;
}

export function PurposeQuestion({ purpose, details, error, onChange }: Props) {
  return (
    <>
      <Choices
        legend="What would you like to achieve?"
        hideLegend
        options={PURPOSES}
        value={purpose}
        onChange={(next) => onChange({ purpose: next, details })}
        columns="sm:grid-cols-2 xl:grid-cols-3"
      />
      {purpose && (
        <TextArea
          {...DETAILS[purpose]}
          maxLength={1000}
          required={purpose === "other"}
          value={details}
          error={error}
          onChange={(event) => onChange({ purpose, details: event.target.value })}
        />
      )}
    </>
  );
}
