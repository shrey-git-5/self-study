import type { Purpose } from "../api/learning";
import { type Choice, Choices } from "../components/Choices";

const PURPOSES: Record<Purpose, Choice> = {
  today: { label: "Learn one thing today", detail: "One lesson, right away", icon: "bolt" },
  work: { label: "Get better at my work", detail: "A short course on one skill", icon: "bag" },
  subject: { label: "Learn a subject properly", detail: "A full path, in order", icon: "layers" },
  exam: { label: "Prepare for an exam", detail: "Follow the syllabus", icon: "page" },
  explore: { label: "Just explore", detail: "Look around first", icon: "compass" },
};

interface Props {
  purpose: Purpose | "";
  onChange: (answer: { purpose: Purpose }) => void;
}

export function PurposeQuestion({ purpose, onChange }: Props) {
  return (
    <Choices
      legend="What do you want from this?"
      hideLegend
      options={PURPOSES}
      value={purpose}
      onChange={(next) => onChange({ purpose: next })}
      columns="max-w-2xl"
    />
  );
}
