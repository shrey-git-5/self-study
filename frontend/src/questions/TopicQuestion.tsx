import { useState } from "react";

import { type Choice, Choices } from "../components/Choices";
import { Field } from "../components/Field";
import { type Area, AREAS } from "../learning/areas";

const OWN = "own";

interface Props {
  area: Area;
  topic: string;
  error?: string;
  onChange: (topic: string) => void;
}

/** The narrower choice inside a category, or the learner's own words. */
export function TopicQuestion({ area, topic, error, onChange }: Props) {
  const topics = area === "other" ? [] : AREAS[area].topics;
  const listed = topics.includes(topic);
  const [own, setOwn] = useState(area === "other" || (topic !== "" && !listed));
  const options: Record<string, Choice> = Object.fromEntries([
    ...topics.map((name) => [name, { label: name }]),
    [OWN, { label: "Something else" }],
  ]);

  return (
    <>
      {area !== "other" && (
        <Choices
          legend="Topics"
          hideLegend
          options={options}
          value={own ? OWN : topic}
          onChange={(next) => {
            setOwn(next === OWN);
            onChange(next === OWN ? "" : next);
          }}
          columns="sm:grid-cols-2 xl:grid-cols-4"
        />
      )}
      {own && (
        <div className="max-w-xl animate-rise">
          <Field
            label="What do you want to learn?"
            type="text"
            maxLength={200}
            required
            value={topic}
            error={error}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      )}
    </>
  );
}
