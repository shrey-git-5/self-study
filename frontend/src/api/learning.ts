import type { Page } from "./auth";
import { request } from "./client";

const BASE = "/api/v1";

export const LEVELS = {
  new: "New to it",
  basic: "Know the basics",
  intermediate: "Use it with some confidence",
  advanced: "Experienced",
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

export interface Preferences {
  daily_minutes: number;
  language: keyof typeof LANGUAGES;
  style: keyof typeof STYLES;
}

export interface NewGoal extends Preferences {
  statement: string;
  level: keyof typeof LEVELS;
  outcome: string;
  target_date: string | null;
}

export interface Job {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  error: string;
  created_at: string;
}

export interface PathSummary {
  id: number;
  title: string;
  status: "draft" | "active";
  module_count: number;
  total_minutes: number;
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
}

export interface Module {
  id: number;
  title: string;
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

async function send<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) {
  return (await request<T>(`${BASE}${path}`, { method, body })).body;
}
const get = async <T>(path: string) => (await request<T>(`${BASE}${path}`)).body;

export const isWorking = (job: Job | null) =>
  job?.status === "queued" || job?.status === "running";

/** The learner's own calendar date, as YYYY-MM-DD. */
export function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const getDefaults = () => get<Preferences>("/account/defaults/");
export const listGoals = (page: number) => get<Page<Goal>>(`/goals/?page=${page}`);
export const getGoal = (id: number) => get<Goal>(`/goals/${id}/`);
export const createGoal = (goal: NewGoal) => send<Goal>("POST", "/goals/", goal);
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
