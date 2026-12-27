import type { Page } from "./auth";
import { isoDate } from "../learning/format";
import type { Area } from "../learning/areas";
import { request } from "./client";

const BASE = "/api/v1";

export const LEVELS = {
  new: "New to it",
  some: "Some knowledge",
  confident: "Confident, need practice",
};
export const STYLES = {
  practical: "Mostly practice",
  balanced: "A mix of both",
  theoretical: "Mostly theory",
};
export const LANGUAGES = {
  en: "English",
  hi: "Hindi",
  bn: "Bengali",
  gu: "Gujarati",
  kn: "Kannada",
  ml: "Malayalam",
  mr: "Marathi",
  pa: "Punjabi",
  ta: "Tamil",
  te: "Telugu",
  ur: "Urdu",
  ar: "Arabic",
  fr: "French",
  de: "German",
  pt: "Portuguese",
  es: "Spanish",
};
export const LESSON_KINDS = {
  lesson: "Lesson",
  practice: "Practice",
  project: "Project",
  assessment: "Assessment",
};

/** How far into the subject a module is. A path goes through them in this order. */
export const PATH_LEVELS = { basic: "Basic", medium: "Medium", advanced: "Advanced" };
export type Level = keyof typeof PATH_LEVELS;

export interface Preferences {
  /** Null when the learner keeps their time flexible. */
  daily_minutes: number | null;
  language: keyof typeof LANGUAGES;
  style: keyof typeof STYLES;
}

export type Purpose = "today" | "work" | "subject" | "exam" | "explore";

export interface LearnerProfile {
  stage:
    | ""
    | "student"
    | "professional"
    | "business"
    | "job_seeker"
    | "homemaker"
    | "retired"
    | "independent"
    | "other";
  background: string;
  /** About the first path, and empty once it is asked for. */
  purpose: Purpose | "";
  area: Area | "";
  topic: string;
  step: number;
  status: "open" | "skipped" | "finished";
}

export interface NewGoal extends Preferences {
  statement: string;
  area: Area;
  level: keyof typeof LEVELS;
  purpose: Purpose;
  details: string;
  target_date: string | null;
}

export interface Job {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  error: string;
  created_at: string;
}

export interface ModuleSummary {
  id: number;
  title: string;
  minutes: number;
}

export interface PathSummary {
  id: number;
  title: string;
  status: "draft" | "active";
  modules: ModuleSummary[];
  total_minutes: number;
  lesson_count: number;
  completed_count: number;
  /** When a lesson was last opened. */
  opened_at: string | null;
  /** The first lesson that is not completed. */
  next_lesson: { id: number; title: string } | null;
}

export interface Goal extends NewGoal {
  id: number;
  created_at: string;
  paths: PathSummary[];
  latest_job: Job | null;
}

export interface Lesson {
  id: number;
  title: string;
  kind: keyof typeof LESSON_KINDS;
  description: string;
  estimated_minutes: number;
  completed: boolean;
}

export interface Module {
  id: number;
  title: string;
  level: Level;
  summary: string;
  objectives: string[];
  requires: number[];
  lessons: Lesson[];
}

export interface Path {
  id: number;
  goal: Goal;
  title: string;
  overview: string;
  prerequisites: string[];
  objectives: string[];
  status: "draft" | "active";
  modules: Module[];
  broken_dependencies: { module: number; requires: number }[];
}

export interface Schedule {
  days: { date: string; sessions: { lesson_id: number; minutes: number }[] }[];
  total_minutes: number;
  finishes_on: string | null;
  target_date: string | null;
  minutes_needed: number | null;
}

type ModuleFields = Pick<Module, "title" | "summary">;
type LessonFields = Pick<Lesson, "title" | "kind" | "description" | "estimated_minutes">;

export async function send<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) {
  return (await request<T>(`${BASE}${path}`, { method, body })).body;
}
export const get = async <T>(path: string) => (await request<T>(`${BASE}${path}`)).body;

export const isWorking = (job: Job | null) =>
  job?.status === "queued" || job?.status === "running";

/** The learner's own calendar date, as YYYY-MM-DD. */
export function today(): string {
  return isoDate(new Date());
}

export const getDefaults = () => get<Preferences>("/account/defaults/");
export const getProfile = () => get<LearnerProfile>("/account/onboarding/");
export const updateProfile = (changes: Partial<LearnerProfile>) =>
  send<LearnerProfile>("PATCH", "/account/onboarding/", changes);
export const listGoals = (page: number) => get<Page<Goal>>(`/goals/?page=${page}`);
export const getGoal = (id: number) => get<Goal>(`/goals/${id}/`);
export const createGoal = (goal: NewGoal) => send<Goal>("POST", "/goals/", goal);
export const setPace = (goalId: number, minutes: number | null) =>
  send<null>("PATCH", `/goals/${goalId}/`, { daily_minutes: minutes });
export const deleteGoal = (id: number) => send<null>("DELETE", `/goals/${id}/`);
export const generatePath = (goalId: number, changeRequest = "") =>
  send<Job>("POST", `/goals/${goalId}/paths/`, { change_request: changeRequest });

export const getPath = (id: number) => get<Path>(`/paths/${id}/`);
export const getSchedule = (id: number) =>
  get<Schedule>(`/paths/${id}/schedule/?start=${today()}`);
export const acceptPath = (id: number) => send<Path>("POST", `/paths/${id}/accept/`);
export const renamePath = (id: number, title: string) =>
  send<Path>("PATCH", `/paths/${id}/`, { title });
export const deletePath = (id: number) => send<null>("DELETE", `/paths/${id}/`);
export const orderPath = (id: number, modules: Module[]) =>
  send<Path>("PUT", `/paths/${id}/order/`, {
    modules: modules.map((module) => ({
      id: module.id,
      lessons: module.lessons.map((lesson) => lesson.id),
    })),
  });

export const addModule = (pathId: number, fields: ModuleFields) =>
  send<Module>("POST", `/paths/${pathId}/modules/`, fields);
export const updateModule = (id: number, fields: ModuleFields) =>
  send<Module>("PATCH", `/modules/${id}/`, fields);
export const deleteModule = (id: number) => send<null>("DELETE", `/modules/${id}/`);
export const addLesson = (moduleId: number, fields: LessonFields) =>
  send<Lesson>("POST", `/modules/${moduleId}/lessons/`, fields);
export const updateLesson = (id: number, fields: LessonFields) =>
  send<Lesson>("PATCH", `/lessons/${id}/`, fields);
export const deleteLesson = (id: number) => send<null>("DELETE", `/lessons/${id}/`);
