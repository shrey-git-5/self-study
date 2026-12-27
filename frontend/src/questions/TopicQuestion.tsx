import { useId, useState } from "react";

import { Button } from "../components/Button";
import { Icon } from "../components/Icon";
import { AREAS } from "../learning/areas";
import { type Area, inArea, isSame, search, type Topic, toTopic } from "../learning/subjects";

export const MAX_TOPICS = 10;

interface Props {
  topics: Topic[];
  /** One topic replaces another, instead of joining a list. */
  single?: boolean;
  text: string;
  onText: (text: string) => void;
  area: Area | null;
  onArea: (area: Area) => void;
  error?: string;
  onChange: (topics: Topic[]) => void;
}

export function addTopic(topics: Topic[], topic: Topic, single = false): Topic[] {
  if (!topic.name || topics.some(({ name }) => isSame(name, topic.name))) return topics;
  return single ? [topic] : [...topics, topic].slice(0, MAX_TOPICS);
}

export function TopicQuestion({
  topics,
  single = false,
  text,
  onText,
  area,
  onArea,
  error,
  onChange,
}: Props) {
  const id = useId();
  const [announcement, setAnnouncement] = useState("");
  const matches = search(text);
  const suggestions = (text.trim() ? matches : area ? inArea(area) : []).filter(
    ({ name }) => !topics.some((topic) => isSame(topic.name, name)),
  );
  const full = !single && topics.length >= MAX_TOPICS;

  function add(topic: Topic) {
    onChange(addTopic(topics, topic, single));
    onText("");
    setAnnouncement(`${topic.name} added`);
  }

  return (
    <>
      <div className="grid gap-2">
        <label htmlFor={id} className="sr-only">
          Subject, topic or qualification
        </label>
        <div className="relative">
          <Icon name="search" className="absolute top-1/2 left-4 size-5.5 -translate-y-1/2 text-muted" />
          <input
            id={id}
            type="text"
            autoComplete="off"
            maxLength={200}
            placeholder="Enter a subject, topic or qualification"
            value={text}
            disabled={full}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(event) => onText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !text.trim()) return;
              event.preventDefault();
              add(toTopic(text, area ?? "other"));
            }}
            className="min-h-14 w-full rounded-control border border-control bg-card pr-4 pl-13 text-lg aria-invalid:border-danger not-placeholder-shown:pr-20"
          />
          {text.trim() && (
            <Button
              variant="text"
              className="absolute top-1/2 right-4 -translate-y-1/2"
              onClick={() => add(toTopic(text, area ?? "other"))}
            >
              Add
            </Button>
          )}
        </div>
        {error && (
          <p id={`${id}-error`} role="alert" className="text-danger">
            {error}
          </p>
        )}
        {full && <p className="text-muted">That is {MAX_TOPICS}, which is plenty to start with.</p>}
        <output className="sr-only">{announcement}</output>
      </div>

      {topics.length > 0 && (
        <ul className="grid gap-2" aria-label="Your topics">
          {topics.map((topic, index) => (
            <li
              key={topic.name}
              className="flex flex-wrap items-center gap-x-4 rounded-control bg-sage px-4 py-1"
            >
              <Icon name={AREAS[topic.area].icon} className="size-5.5 text-accent" />
              <span className="min-w-0 flex-1 py-2 font-medium wrap-anywhere">{topic.name}</span>
              {topics.length > 1 &&
                (index === 0 ? (
                  <span className="text-muted">Planned first</span>
                ) : (
                  <Button
                    variant="text"
                    aria-label={`Plan ${topic.name} first`}
                    onClick={() => onChange([topic, ...topics.filter((other) => other !== topic)])}
                  >
                    Plan first
                  </Button>
                ))}
              <Button
                variant="text"
                aria-label={`Remove ${topic.name}`}
                onClick={() => onChange(topics.filter((other) => other !== topic))}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <fieldset>
        <legend className="mb-3 text-muted">Or look through an area</legend>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {(Object.keys(AREAS) as Area[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={area === key}
              onClick={() => {
                onArea(key);
                onText("");
              }}
              className="flex min-h-18 items-center gap-2.5 rounded-control border border-control/60 bg-card px-2.5 py-2 text-left max-sm:text-base leading-snug font-medium transition-colors hover:border-accent aria-pressed:border-accent aria-pressed:bg-sage sm:px-4"
            >
              <Icon name={AREAS[key].icon} className="size-6 text-accent" />
              {AREAS[key].label}
            </button>
          ))}
        </div>
        {area === "other" && !text.trim() && (
          <p className="mt-4 text-muted">Type it above. Any subject is fine.</p>
        )}
        {suggestions.length > 0 && !full && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Suggestions">
            {suggestions.map((topic) => (
              <li key={topic.name}>
                <button
                  type="button"
                  onClick={() => add(topic)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-line bg-card px-3 hover:border-accent"
                >
                  <Icon name="plus" className="size-4 text-accent" />
                  {topic.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
    </>
  );
}
