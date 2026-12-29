import { LESSON_KINDS, type Module } from "../api/learning";
import { duration } from "./format";
import { Step } from "./Step";

const RISE_GAP_S = 0.07;
const LAST_RISE_S = 2;

interface Props {
  module: Module;
  index: number;
  /** For a path that has just been planned: how many lessons come before this module. */
  risesAfter?: number;
}

export function ModuleDetails({ module, index, risesAfter }: Props) {
  const rise = (position: number) =>
    risesAfter === undefined
      ? {}
      : {
          animation: "var(--animate-rise)",
          animationDelay: `${Math.min((risesAfter + position) * RISE_GAP_S, LAST_RISE_S)}s`,
        };
  const minutes = module.lessons.reduce((sum, lesson) => sum + lesson.estimated_minutes, 0);
  return (
    <li id={`module-${module.id}`} className="border-t border-line py-8 first:border-t-0 first:pt-0" style={rise(0)}>
      <div className="flex items-start gap-4">
        <Step index={index} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6">
            <h3 className="font-display text-2xl leading-tight font-medium sm:text-3xl">{module.title}</h3>
            <span className="text-muted">{duration(minutes)}</span>
          </div>
          {module.summary && <p className="mt-1 max-w-2xl">{module.summary}</p>}
          <ol className="mt-5">
            {module.lessons.map((lesson, position) => (
              <li
                key={lesson.id}
                className="grid grid-cols-[1fr_auto] gap-x-6 border-t border-line py-3"
                style={rise(position + 1)}
              >
                <p className="font-semibold">
                  {lesson.title}
                  {lesson.kind !== "lesson" && (
                    <span className="font-normal text-muted">
                      , {LESSON_KINDS[lesson.kind].toLowerCase()}
                    </span>
                  )}
                </p>
                <span className="text-muted tabular-nums">{duration(lesson.estimated_minutes)}</span>
                {lesson.description && <p className="text-muted">{lesson.description}</p>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </li>
  );
}
