import type { Level } from "../api/learning";
import type { Test } from "../api/study";

export const LEVEL_ORDER: Level[] = ["basic", "medium", "advanced"];

export const homeOf = (test: Test) =>
  test.lesson ? `/lessons/${test.lesson}` : `/paths/${test.path}`;
export const subjectOf = (test: Test) => test.lesson_title ?? test.path_title;
