import type { Module, ModuleSummary } from "../api/learning";

export function moveModule(modules: Module[], index: number, step: -1 | 1): Module[] {
  const next = [...modules];
  const [moved] = next.splice(index, 1);
  if (moved) next.splice(index + step, 0, moved);
  return next;
}

/** Moves a lesson one place. Past the edge of its module, it joins the neighbouring one. */
export function moveLesson(
  modules: Module[],
  moduleIndex: number,
  lessonIndex: number,
  step: -1 | 1,
): Module[] {
  const next = modules.map((module) => ({ ...module, lessons: [...module.lessons] }));
  const from = next[moduleIndex];
  const [moved] = from?.lessons.splice(lessonIndex, 1) ?? [];
  if (!from || !moved) return modules;

  const target = lessonIndex + step;
  if (target >= 0 && target <= from.lessons.length) {
    from.lessons.splice(target, 0, moved);
    return next;
  }
  const neighbour = next[moduleIndex + step];
  if (!neighbour) return modules;
  neighbour.lessons.splice(step === 1 ? 0 : neighbour.lessons.length, 0, moved);
  return next;
}

export const summarise = (modules: Module[]): ModuleSummary[] =>
  modules.map(({ id, title, lessons }) => ({
    id,
    title,
    minutes: lessons.reduce((sum, lesson) => sum + lesson.estimated_minutes, 0),
  }));
