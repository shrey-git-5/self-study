import { LESSON_KINDS, type Module } from "../api/learning";
import { cloth } from "./books";
import { duration } from "./format";

export function ModuleDetails({ module, index }: { module: Module; index: number }) {
  const minutes = module.lessons.reduce((sum, lesson) => sum + lesson.estimated_minutes, 0);
  return (
    <li id={`module-${module.id}`} className="border-t border-line py-8 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-4">
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-[3px] font-display text-2xl font-extrabold shadow-[inset_0_-4px_0_rgb(38_18_31/0.16)] ${cloth(index).cover}`}
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6">
            <h3 className="font-display text-3xl leading-tight font-bold">{module.title}</h3>
            <span className="text-muted">{duration(minutes)}</span>
          </div>
          {module.summary && <p className="mt-1 max-w-2xl">{module.summary}</p>}
          <ol className="mt-5">
            {module.lessons.map((lesson) => (
              <li
                key={lesson.id}
                className="grid grid-cols-[1fr_auto] gap-x-6 border-t border-line py-3"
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
