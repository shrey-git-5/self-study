import { type KeyboardEvent, type ReactNode, useState } from "react";
import { useNavigate } from "react-router";

import { isWorking, type Job } from "../api/learning";
import {
  addOwnNote,
  ask,
  deleteOwnNote,
  notesPdf,
  openLessonTest,
  type Study,
  type Video,
  type VideoNotes,
  writeNotes,
} from "../api/study";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { Icon } from "../components/Icon";
import { Notice } from "../components/Notice";
import { PdfLinks } from "./PdfLinks";
import { TimeLink } from "./Times";

export interface PanelProps {
  study: Study;
  /** The video being watched, if one is chosen. */
  video: Video | null;
  reload: () => void;
  onSeek: (seconds: number) => void;
  /** Where the video is now, or null if that is not known. */
  timeNow: () => number | null;
}

const TABS = { summary: "Summary", notes: "Notes", ask: "Ask", test: "Test" };
type Tab = keyof typeof TABS;

const failure = (job: Job | null) => (job?.status === "failed" ? job.error : null);

function Writing({ children }: { children: ReactNode }) {
  return (
    <output className="grid gap-4">
      <span>{children}</span>
      <span className="grid animate-pulse gap-3" aria-hidden="true">
        {["w-full", "w-11/12", "w-4/5", "w-full", "w-2/3"].map((width, line) => (
          <span key={`${width}-${line}`} className={`h-3 rounded-full bg-line ${width}`} />
        ))}
      </span>
    </output>
  );
}

const useNotesWriting = (lessonId: number, reload: () => void) =>
  useSubmit(async () => {
    await writeNotes(lessonId);
    reload();
  });

const NotesBeingWritten = () => (
  <Writing>
    Watching the video and writing. This takes about a minute or two. You can start watching.
  </Writing>
);

/** What Summary and Notes show until both are written. They are made together. */
function NotesNeeded({ study, video, reload }: PanelProps) {
  const writing = useNotesWriting(study.lesson.id, reload);
  if (!video) {
    return <p>Choose a video first. The AI can then watch it and write a summary and notes.</p>;
  }
  if (isWorking(study.jobs.notes) || writing.busy) return <NotesBeingWritten />;
  if (video.seconds > study.notes_max_seconds) {
    return (
      <p>
        This video is longer than {Math.floor(study.notes_max_seconds / 60)} minutes, which is too
        long for a summary. Choose a shorter one to get a summary and notes.
      </p>
    );
  }
  const error = writing.error?.message ?? failure(study.jobs.notes);
  return (
    <div className="grid justify-items-start gap-4">
      {error && <Notice tone="error">{error}</Notice>}
      <p>
        The AI watches this video and writes a summary of all of it, and handwritten-style notes
        that you can keep as a PDF.
      </p>
      <Button onClick={() => void writing.run()}>
        {error ? "Try again" : "Write the summary and notes"}
      </Button>
    </div>
  );
}

/** Offers to write old notes again, because they lack what new ones have. */
function OutdatedNotes({ study, reload }: PanelProps) {
  const writing = useNotesWriting(study.lesson.id, reload);
  if (!study.notes?.outdated) return null;
  if (isWorking(study.jobs.notes) || writing.busy) return <NotesBeingWritten />;
  const error = writing.error?.message ?? failure(study.jobs.notes);
  return (
    <div className="grid justify-items-start gap-3 rounded-control bg-sage p-4">
      {error && <Notice tone="error">{error}</Notice>}
      <p>These were written the old way. New ones follow the whole video, part by part.</p>
      <Button variant="secondary" onClick={() => void writing.run()}>
        Write the new summary and notes
      </Button>
    </div>
  );
}

const Checked = () => (
  <p className="border-t border-line pt-3 text-base text-muted">
    Written by AI. It can miss or mistake something, so check what matters in the video.
  </p>
);

function Summary(props: PanelProps) {
  const { notes } = props.study;
  if (!notes) return <NotesNeeded {...props} />;
  return (
    <div className="grid gap-6">
      <OutdatedNotes {...props} />
      <p className="text-lg leading-relaxed">{notes.summary}</p>
      {notes.summary_parts.length > 0 && (
        <ol aria-label="The video, part by part" className="grid gap-5">
          {notes.summary_parts.map(({ heading, text, at }) => (
            <li key={`${at}-${heading}`} className="grid gap-1.5 border-t border-line pt-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-xl leading-snug font-medium">{heading}</h3>
                <TimeLink seconds={at} onSeek={props.onSeek} />
              </div>
              <p className="leading-relaxed whitespace-pre-line">{text}</p>
            </li>
          ))}
        </ol>
      )}
      <Checked />
    </div>
  );
}

function OwnNotes({ study, video, reload, onSeek, timeNow }: PanelProps) {
  const [text, setText] = useState("");
  const adding = useSubmit(async () => {
    if (!text.trim()) return;
    await addOwnNote(study.lesson.id, text.trim(), video ? timeNow() : null);
    setText("");
    reload();
  });
  return (
    <section className="grid gap-3">
      <h3 className="font-display text-2xl font-medium">My notes</h3>
      <form onSubmit={adding.onSubmit} className="grid gap-2">
        <textarea
          aria-label="Write a note"
          placeholder={video ? "Write a note at this moment of the video" : "Write a note"}
          rows={2}
          maxLength={2000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="w-full rounded-control border border-control bg-card px-3 py-2"
        />
        <Button
          type="submit"
          variant="secondary"
          className="justify-self-start"
          busy={adding.busy}
          disabled={!text.trim()}
        >
          Save note
        </Button>
      </form>
      {adding.error && <Notice tone="error">{adding.error.message}</Notice>}
      <ul className="grid gap-2">
        {study.own_notes.map((note) => (
          <OwnNoteItem
            key={note.id}
            text={note.text}
            onDelete={async () => {
              await deleteOwnNote(note.id);
              reload();
            }}
          >
            {note.at_seconds !== null && (
              <TimeLink
                seconds={note.at_seconds}
                onSeek={note.youtube_id === video?.youtube_id ? onSeek : undefined}
              />
            )}
          </OwnNoteItem>
        ))}
      </ul>
    </section>
  );
}

function OwnNoteItem({
  text,
  onDelete,
  children,
}: {
  text: string;
  onDelete: () => Promise<void>;
  children: ReactNode;
}) {
  const deleting = useSubmit(onDelete);
  return (
    <li className="rounded-control bg-honey/60 px-3 py-2">
      <p className="wrap-anywhere whitespace-pre-wrap">{text}</p>
      <div className="flex items-center justify-between gap-3">
        {children || <span />}
        <button
          type="button"
          disabled={deleting.busy}
          onClick={() => void deleting.run()}
          aria-label={`Delete the note "${text}"`}
          className="py-1 text-base text-accent underline underline-offset-4"
        >
          Delete
        </button>
      </div>
      {deleting.error && <Notice tone="error">{deleting.error.message}</Notice>}
    </li>
  );
}

function Point({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-amber" />
      <span>{children}</span>
    </li>
  );
}

/** The notes of the video in a handwriting style, like their PDF. */
function VideoNotesText({ notes, onSeek }: { notes: VideoNotes; onSeek: PanelProps["onSeek"] }) {
  const heading = "mb-2 text-2xl leading-tight font-bold text-accent-strong";
  return (
    <div className="grid gap-7 font-hand text-lg leading-relaxed">
      {notes.key_points.length > 0 && (
        <section>
          <h3 className={heading}>Remember</h3>
          <ul className="grid gap-2.5">
            {notes.key_points.map(({ text, at }) => (
              <Point key={text}>
                {text} <TimeLink seconds={at} onSeek={onSeek} />
              </Point>
            ))}
          </ul>
        </section>
      )}
      {notes.terms.length > 0 && (
        <section>
          <h3 className={heading}>Words to know</h3>
          <dl className="grid gap-2.5">
            {notes.terms.map(({ term, meaning, at }) => (
              <div key={term}>
                <dt className="inline font-bold">{term}: </dt>
                <dd className="inline">
                  {meaning} <TimeLink seconds={at} onSeek={onSeek} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {notes.sections.map((section) => (
        <section key={section.heading}>
          <h3 className={heading}>{section.heading}</h3>
          <ul className="grid gap-2.5">
            {section.points.map(({ text, at, source }) => (
              <Point key={`${at}-${text}`}>
                {text} <TimeLink seconds={at} onSeek={onSeek} />
                {source === "shown" && <span className="text-base text-muted"> on screen</span>}
              </Point>
            ))}
          </ul>
          {section.steps.length > 0 && (
            <ol className="mt-4 grid justify-items-center">
              {section.steps.map((step, index) => (
                <li key={step} className="grid w-full justify-items-center">
                  {index > 0 && <Icon name="arrow" className="my-1 size-5 rotate-90 text-amber" />}
                  <span className="w-full rounded-control border-2 border-accent/50 px-3 py-1.5 text-center">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
      {notes.unclear.length > 0 && (
        <section>
          <h3 className="mb-2 text-xl font-bold">Not clear in the video</h3>
          <ul className="grid list-disc gap-1 pl-5 text-muted">
            {notes.unclear.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Notes(props: PanelProps) {
  const { notes, lesson } = props.study;
  return (
    <div className="grid gap-7">
      {notes ? (
        <PdfLinks url={notesPdf(lesson.id)} label="Open the notes (PDF)" />
      ) : (
        <NotesNeeded {...props} />
      )}
      <OutdatedNotes {...props} />
      <OwnNotes {...props} />
      {notes && (
        <>
          <VideoNotesText notes={notes} onSeek={props.onSeek} />
          <Checked />
        </>
      )}
    </div>
  );
}

const STARTERS = [
  "Explain this lesson in simple words",
  "Give me an example",
  "What mistakes do people make here?",
];

const showInView = (marker: HTMLElement | null) => marker?.scrollIntoView({ block: "nearest" });

function Ask({ study, video, reload, onSeek }: PanelProps) {
  const [text, setText] = useState("");
  const waiting = isWorking(study.jobs.answer);
  const sending = useSubmit(async () => {
    if (!text.trim()) return;
    await ask(study.lesson.id, text.trim());
    setText("");
    reload();
  });
  const last = study.questions.at(-1);
  const error = sending.error?.message ?? failure(study.jobs.answer);

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!waiting) event.currentTarget.form?.requestSubmit();
  }

  return (
    <div className="flex min-h-full flex-col gap-6">
      {study.questions.length === 0 && (
        <div className="grid justify-items-start gap-2.5">
          <p className="mb-1">
            Ask anything about this lesson.
            {video && !study.notes && " With notes, answers can also point to the video."}
          </p>
          {STARTERS.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => setText(question)}
              className="min-h-11 rounded-control border border-line px-3 text-left hover:border-accent hover:bg-sage"
            >
              {question}
            </button>
          ))}
        </div>
      )}
      <ol className="grid gap-6">
        {study.questions.map((question) => (
          <li key={question.id} className="grid gap-3">
            <p className="justify-self-end rounded-panel rounded-br-sm bg-sage px-4 py-2.5 font-medium wrap-anywhere">
              {question.text}
            </p>
            {question.answer ? (
              <div className="grid gap-2">
                <p className="leading-relaxed wrap-anywhere whitespace-pre-wrap">{question.answer}</p>
                {question.times.length > 0 && (
                  <p className="flex flex-wrap items-center gap-2 text-base text-muted">
                    In the video
                    {question.times.map((seconds) => (
                      <TimeLink
                        key={seconds}
                        seconds={seconds}
                        onSeek={question.youtube_id === video?.youtube_id ? onSeek : undefined}
                      />
                    ))}
                  </p>
                )}
                {!question.from_video && (
                  <p className="text-base text-muted">From general knowledge, not from the video.</p>
                )}
              </div>
            ) : (
              waiting && question === last && <Writing>Thinking</Writing>
            )}
          </li>
        ))}
      </ol>
      {/* A new question or answer makes a new marker, which brings the end into view. */}
      {last && <div key={`${last.id}-${last.answer.length}`} ref={showInView} />}
      <form
        onSubmit={sending.onSubmit}
        className="sticky -bottom-6 mt-auto -mb-6 grid gap-2 bg-card pb-5 sm:-bottom-7 sm:-mb-7"
      >
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex items-end gap-2 rounded-control border border-control p-1.5 has-focus-visible:border-accent">
          <textarea
            aria-label="Ask about this lesson"
            placeholder="Ask about this lesson"
            rows={text.length > 45 ? 3 : 1}
            maxLength={1000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={sendOnEnter}
            className="min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 outline-none"
          />
          <Button
            type="submit"
            aria-label="Send"
            busy={sending.busy}
            disabled={waiting || !text.trim()}
            className="size-11 px-0"
          >
            <Icon name="send" className="size-5" />
          </Button>
        </div>
        <p className="text-sm text-muted">Answers come from AI and can be wrong.</p>
      </form>
    </div>
  );
}

function TestTab({ study }: PanelProps) {
  const navigate = useNavigate();
  const opening = useSubmit(async () => {
    const test = await openLessonTest(study.lesson.id);
    await navigate(`/tests/${test.id}`);
  });
  const { test } = study;
  const isDone = Boolean(test?.submitted_at);
  return (
    <div className="grid justify-items-start gap-4">
      <h3 className="font-display text-2xl font-medium">Check what you know</h3>
      {opening.error && <Notice tone="error">{opening.error.message}</Notice>}
      {test && isDone && (
        <p className="text-lg">
          Last time you had {test.correct_count} of {test.question_count} right.
        </p>
      )}
      <p>
        Questions on this lesson{study.notes && " and its notes"}: first basic, then medium, then
        advanced. At the end you get your score, your weak points and what to study for each.
      </p>
      <Button busy={opening.busy} onClick={() => void opening.run()}>
        {test ? (isDone ? "Take a new test" : "Go on with the test") : "Start the test"}
      </Button>
      {test && isDone && (
        <Button variant="text" onClick={() => void navigate(`/tests/${test.id}`)}>
          See the last result
        </Button>
      )}
    </div>
  );
}

const CONTENT = { summary: Summary, notes: Notes, ask: Ask, test: TestTab };

/** Everything that helps with a lesson, always beside the video. */
export function StudyPanel(props: PanelProps) {
  const [tab, setTab] = useState<Tab>("summary");
  const names = Object.keys(TABS) as Tab[];
  const Content = CONTENT[tab];

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = names[(names.indexOf(tab) + step + names.length) % names.length] ?? tab;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <section
      aria-label="Study tools"
      className="flex flex-col rounded-panel border border-line bg-card max-xl:min-h-96 xl:sticky xl:top-6 xl:h-[calc(100dvh-17rem)] xl:min-h-[30rem]"
    >
      <div role="tablist" className="grid grid-cols-4 gap-1 border-b border-line p-2.5">
        {names.map((name) => (
          <button
            key={name}
            id={`tab-${name}`}
            type="button"
            role="tab"
            aria-selected={tab === name}
            aria-controls="study-panel"
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
            onKeyDown={onKeyDown}
            className="min-h-11 rounded-control font-medium hover:bg-paper aria-selected:bg-sage aria-selected:font-semibold"
          >
            {TABS[name]}
          </button>
        ))}
      </div>
      <div
        id="study-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto p-6 sm:p-7"
      >
        <Content {...props} />
      </div>
    </section>
  );
}
