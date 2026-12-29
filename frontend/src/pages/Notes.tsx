import { useCallback, useState } from "react";
import { Link } from "react-router";

import type { Page as ResultPage } from "../api/auth";
import { type LessonNotes, listNotes, notesPdf } from "../api/study";
import { useLoaded } from "../auth/useLoaded";
import { ButtonLink } from "../components/ButtonLink";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { Pages } from "../components/Pages";
import { clock } from "../learning/format";
import { PdfLinks } from "../study/PdfLinks";

/** Every lesson with a summary or the learner's own notes, last opened first. */
export function Notes() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => listNotes(page), [page]);
  const { data, error } = useLoaded<ResultPage<LessonNotes>>(load);
  return (
    <Page title="Notes" intro="Summaries and your own notes from every lesson.">
      {error && <Notice tone="error">{error}</Notice>}
      {!data && !error && <p className="text-muted">Loading</p>}
      {data?.count === 0 && (
        <div className="grid max-w-xl justify-items-start gap-4 rounded-panel border border-line bg-card p-7">
          <h2 className="text-3xl leading-tight">No notes yet</h2>
          <p className="text-lg">
            Open a lesson and choose a video. The AI writes a summary and notes from it, and you can
            add your own.
          </p>
          <ButtonLink to="/learning">Go to my learning</ButtonLink>
        </div>
      )}
      <ul className="grid gap-5">
        {data?.results.map((lesson) => (
          <li key={lesson.id} className="grid gap-4 rounded-panel border border-line bg-card p-6">
            <div>
              <h2 className="text-2xl leading-tight">
                <Link to={`/lessons/${lesson.id}`} className="hover:text-accent">
                  {lesson.title}
                </Link>
              </h2>
              <p className="text-base text-muted">{lesson.path_title}</p>
            </div>
            {lesson.summary && <p className="max-w-3xl">{lesson.summary}</p>}
            {lesson.own_notes.length > 0 && (
              <ul className="grid max-w-3xl gap-2">
                {lesson.own_notes.map((note) => (
                  <li key={note.id} className="rounded-control bg-honey/60 px-3 py-2 wrap-anywhere whitespace-pre-wrap">
                    {note.text}
                    {note.at_seconds !== null && (
                      <span className="ml-2 text-base text-muted tabular-nums">
                        {clock(note.at_seconds)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {lesson.summary !== null && (
                <PdfLinks url={notesPdf(lesson.id)} label="Open the notes (PDF)" />
              )}
              <ButtonLink variant="secondary" to={`/lessons/${lesson.id}`}>
                Open the lesson
              </ButtonLink>
            </div>
          </li>
        ))}
      </ul>
      <Pages of={data} page={page} onPage={setPage} />
    </Page>
  );
}
