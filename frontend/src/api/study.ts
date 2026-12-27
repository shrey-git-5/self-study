import type { Area } from "../learning/areas";
import type { Page } from "./auth";
import { get, type Job, LESSON_KINDS, type Level, send } from "./learning";

export interface Video {
  youtube_id: string;
  title: string;
  channel: string;
  published_on: string;
  seconds: number;
}

export interface LessonVideo {
  video: Video;
  /** Empty for a video the learner added, or when the order is YouTube's own. */
  why: string;
  is_chosen: boolean;
}

export interface VideoNotes {
  summary: string;
  key_points: { text: string; at: number }[];
  sections: {
    heading: string;
    points: { text: string; at: number; source: "spoken" | "shown" | "both" }[];
  }[];
  /** What the AI could not hear or see properly. */
  unclear: string[];
}

export interface OwnNote {
  id: number;
  text: string;
  at_seconds: number | null;
  /** The video that the time belongs to. */
  youtube_id: string | null;
}

export interface Question {
  id: number;
  text: string;
  answer: string;
  from_video: boolean;
  times: number[];
  youtube_id: string | null;
}

export type TestKind = "lesson" | "start" | "final";

export interface TestSummary {
  id: number;
  kind: TestKind;
  path: number;
  path_title: string;
  lesson: number | null;
  lesson_title: string | null;
  question_count: number;
  correct_count: number | null;
  submitted_at: string | null;
}

export interface TestQuestion {
  prompt: string;
  options: string[];
  /** These are sent once the test is submitted. */
  correct?: number;
  explanation?: string;
  lesson_id?: number;
  lesson_title?: string;
}

export interface Test extends Omit<TestSummary, "question_count"> {
  questions: TestQuestion[];
  answers: (number | null)[];
  job: Job | null;
  starting_test: TestSummary | null;
}

export interface Study {
  lesson: {
    id: number;
    title: string;
    kind: keyof typeof LESSON_KINDS;
    description: string;
    estimated_minutes: number;
    level: Level;
    path_id: number;
    area: Area;
  };
  progress: { position_seconds: number; completed: boolean };
  videos: LessonVideo[];
  notes: VideoNotes | null;
  notes_max_seconds: number;
  own_notes: OwnNote[];
  questions: Question[];
  test: TestSummary | null;
  jobs: Record<"videos" | "notes" | "answer" | "test", Job | null>;
}

export interface LessonNotes {
  id: number;
  title: string;
  path_id: number;
  path_title: string;
  summary: string | null;
  own_notes: OwnNote[];
}

const lesson = (id: number) => `/lessons/${id}`;

export const getStudy = (id: number) => get<Study>(`${lesson(id)}/study/`);
export const saveProgress = (
  id: number,
  changes: { position_seconds?: number; completed?: boolean },
) => send<null>("PUT", `${lesson(id)}/progress/`, changes);
export const findVideos = (id: number) => send<Job>("POST", `${lesson(id)}/videos/`);
export const searchVideos = (id: number, text: string) =>
  get<Video[]>(`${lesson(id)}/videos/search/?${new URLSearchParams({ q: text })}`);
export const chooseVideo = (id: number, youtubeId: string) =>
  send<null>("PUT", `${lesson(id)}/video/`, { youtube_id: youtubeId });
export const writeNotes = (id: number) => send<Job | null>("POST", `${lesson(id)}/notes/`);
export const addOwnNote = (id: number, text: string, atSeconds: number | null) =>
  send<OwnNote>("POST", `${lesson(id)}/own-notes/`, { text, at_seconds: atSeconds });
export const deleteOwnNote = (id: number) => send<null>("DELETE", `/own-notes/${id}/`);
export const ask = (id: number, text: string) =>
  send<Job>("POST", `${lesson(id)}/questions/`, { text });
export const openLessonTest = (id: number) => send<TestSummary>("POST", `${lesson(id)}/test/`);
export const openPathTest = (pathId: number, kind: "start" | "final") =>
  send<TestSummary>("POST", `/paths/${pathId}/tests/`, { kind });

export const getTest = (id: number) => get<Test>(`/tests/${id}/`);
export const sendAnswers = (id: number, answers: (number | null)[]) =>
  send<Test>("POST", `/tests/${id}/answers/`, { answers });
export const listTests = (page: number) => get<Page<TestSummary>>(`/tests/?page=${page}`);
export const listNotes = (page: number) => get<Page<LessonNotes>>(`/notes/?page=${page}`);
