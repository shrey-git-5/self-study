import { Link } from "react-router";

import { LESSON_KINDS, type Level, type Module, PATH_LEVELS } from "../api/learning";
import { GoArrow } from "../components/GoArrow";
import { Icon } from "../components/Icon";
import { duration, plural } from "./format";

const RISE_GAP_S = 0.06;
const LAST_RISE_S = 1.6;

const ABOUT: Record<Level, string> = {
  basic: "Start here. Nothing is assumed.",
  medium: "Put the basics to use.",
  advanced: "What experienced people do.",
};

interface Props {
  modules: Module[];
  /** The lesson to do next. */
  nextId?: number;
  /** A path that was just planned arrives with its lessons rising in. */
  rising: boolean;
}

/** Runs of modules with the same level. An edited path can come back to a level. */
function byLevel(modules: Module[]) {
  const groups: { level: Level; modules: Module[] }[] = [];
  for (const module of modules) {
    const last = groups.at(-1);
    if (last?.level === module.level) last.modules.push(module);
    else groups.push({ level: module.level, modules: [module] });
  }
  return groups;
}

/** Every lesson of a path, from basic to advanced. */
export function LevelList({ modules, nextId, rising }: Props) {
  const numbers = new Map(
    modules.flatMap((module) => module.lessons).map(({ id }, index) => [id, index + 1]),
  );
  return (
    <div className="grid gap-12">
      {byLevel(modules).map(({ level, modules: group }) => (
        <section key={group[0]?.id}>
          <div className="mb-4 flex flex-wrap items-baseline gap-x-4 border-b-2 border-accent pb-2">
            <h2 className="text-4xl leading-tight">{PATH_LEVELS[level]}</h2>
            <p className="text-muted">{ABOUT[level]}</p>
            <p className="ml-auto text-muted">
              {plural(group.reduce((sum, module) => sum + module.lessons.length, 0), "lesson")}
            </p>
          </div>
          <div className="grid gap-7">
            {group.map((module) => (
              <div key={module.id}>
                <h3 className="text-xl font-semibold">{module.title}</h3>
                {module.summary && <p className="mb-3 max-w-3xl text-muted">{module.summary}</p>}
                <ol className="grid gap-2.5">
                  {module.lessons.map((lesson) => {
                    const number = numbers.get(lesson.id) ?? 0;
                    return (
                      <li
                        key={lesson.id}
                        style={
                          rising
                            ? {
                                animation: "var(--animate-rise)",
                                animationDelay: `${Math.min(number * RISE_GAP_S, LAST_RISE_S)}s`,
                              }
                            : undefined
                        }
                      >
                        <Link
                          to={`/lessons/${lesson.id}`}
                          className={`group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 rounded-panel border bg-card p-3.5 transition-[border-color,box-shadow] hover:border-control hover:shadow-[0_8px_20px_rgb(37_54_43/0.08)] md:grid-cols-[auto_minmax(0,1.1fr)_6.5rem_minmax(0,1.4fr)_auto] md:gap-x-6 ${
                            lesson.id === nextId ? "border-accent" : "border-line"
                          }`}
                        >
                          <span className="grid size-11 place-items-center rounded-control bg-honey text-lg font-semibold text-amber-ink tabular-nums">
                            {String(number).padStart(2, "0")}
                          </span>
                          <span className="font-display text-xl leading-snug font-medium">
                            {lesson.title}
                            {lesson.kind !== "lesson" && (
                              <span className="ml-2 rounded-md bg-sage px-2 py-0.5 font-sans text-sm font-medium">
                                {LESSON_KINDS[lesson.kind]}
                              </span>
                            )}
                          </span>
                          <span className="flex items-center gap-2 text-base whitespace-nowrap max-md:order-1 max-md:col-start-2">
                            <Icon name="clock" className="size-5" />
                            {duration(lesson.estimated_minutes)}
                          </span>
                          <span className="text-base leading-snug max-md:hidden">
                            {lesson.description}
                          </span>
                          <GoArrow done={lesson.completed} />
                          <span className="sr-only">{lesson.completed && "Completed"}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
