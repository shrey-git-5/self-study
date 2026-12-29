import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { PATH_LEVELS } from "../api/learning";
import {
  type LevelScore,
  markedNotesPdf,
  saveProgress,
  type Test,
  type TestQuestion,
  type TestResult as Result,
  type TestSummary,
  type WeakPoint,
} from "../api/study";
import desk from "../art/scenes/desk.webp";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { Icon } from "../components/Icon";
import { Notice } from "../components/Notice";
import { clock } from "../learning/format";
import { PdfLinks } from "./PdfLinks";
import { homeOf, subjectOf } from "./tests";

/** From this share of right answers on, a level counts as known. */
const KNOWN_SHARE = 0.7;

/** One sentence on what the score means. */
function verdict({ correct, total, levels }: Result): string {
  if (correct === total) return "Everything right. Go on to the next one.";
  // The first level that needs work, because later ones build on it.
  const level = levels.find((score) => score.correct / score.total < KNOWN_SHARE)?.level;
  if (level === "basic") return "Start with the basics. The rest builds on them.";
  if (level === "medium") return "You know the basics. Work on the medium part next.";
  if (level === "advanced") return "Basic and medium are fine. The advanced part needs work.";
  // A test from before questions had levels, or one with only a slip here and there.
  return "Go over the points below, then try again.";
}

function Bars({ levels, before }: { levels: LevelScore[]; before: TestSummary | null }) {
  const rows = [
    ...levels.map(({ level, correct, total }) => ({
      label: PATH_LEVELS[level],
      right: correct,
      of: total,
      bar: "bg-accent",
    })),
    ...(before
      ? [
          {
            label: "Before",
            right: before.correct_count ?? 0,
            of: before.question_count,
            bar: "bg-control",
          },
        ]
      : []),
  ];
  if (rows.length === 0) return null;
  return (
    <dl className="grid gap-3">
      {rows.map(({ label, right, of, bar }) => (
        <div key={label} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-4 text-lg">
          <dt>{label}</dt>
          <div className="h-3.5 overflow-hidden rounded-full bg-card" aria-hidden="true">
            <div className={`h-full rounded-full ${bar}`} style={{ width: `${(right / of) * 100}%` }} />
          </div>
          <dd className="font-semibold tabular-nums">
            {right} of {of}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface WeakPointProps {
  point: WeakPoint;
  /** The video that the times of the notes belong to. */
  youtubeId: string | null;
  isStart: boolean;
}

function WeakPointItem({ point, youtubeId, isStart }: WeakPointProps) {
  const numbers = point.questions.map((index) => index + 1);
  return (
    <li className="grid gap-4 rounded-panel border border-line bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <h3 className="font-display text-2xl leading-tight font-medium">{point.topic}</h3>
          <p className="text-base text-muted">
            {point.level && `${PATH_LEVELS[point.level]} · `}
            {numbers.length === 1 ? "Question" : "Questions"} {numbers.join(", ")}
          </p>
        </div>
        <ButtonLink
          variant="secondary"
          to={`/lessons/${point.lesson_id}`}
          aria-label={`${isStart ? "Learn" : "Study"} ${point.topic} in the lesson ${point.lesson_title}`}
        >
          {isStart ? "Learn this" : "Study this again"}
        </ButtonLink>
      </div>
      {point.study && <p className="text-lg">{point.study}</p>}
      {point.notes.length > 0 && (
        <div className="grid gap-2">
          <h4 className="font-semibold">In your notes</h4>
          <ul className="grid gap-3">
            {point.notes.map(({ heading, text, at }) => (
              <li key={`${at}-${text}`}>
                <mark className="box-decoration-clone font-hand text-lg rounded-sm bg-marker px-1 py-0.5 leading-relaxed text-ink">
                  {text}
                </mark>
                <span className="block px-1 text-base text-muted">
                  {heading}
                  {youtubeId && (
                    <>
                      {" · "}
                      <Link
                        to={`/lessons/${point.lesson_id}?${new URLSearchParams({ video: youtubeId, at: String(at) })}`}
                        className="text-accent underline underline-offset-4"
                      >
                        Watch from {clock(at)}
                      </Link>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

function Review({
  question,
  given,
  number,
}: {
  question: TestQuestion;
  given: number | null;
  number: number;
}) {
  const isRight = given === question.correct;
  return (
    <li className="grid gap-3 rounded-panel border border-line bg-card p-5 sm:p-6">
      <div>
        {question.level && (
          <p className="text-base font-semibold text-amber-ink">{PATH_LEVELS[question.level]}</p>
        )}
        <h3 className="text-lg font-semibold">
          {number}. {question.prompt}
        </h3>
      </div>
      <ul className="grid gap-1.5">
        {question.options.map((option, index) => {
          const isAnswer = index === question.correct;
          const isMistake = index === given && !isAnswer;
          return (
            <li
              key={option}
              className={`flex items-center gap-3 rounded-control px-3 py-2 ${
                isAnswer ? "bg-sage font-medium" : isMistake ? "bg-danger-surface" : ""
              }`}
            >
              {option}
              {isAnswer && (
                <span className="ml-auto flex items-center gap-1 text-base whitespace-nowrap">
                  <Icon name="check" className="size-5 text-accent" />
                  {isRight ? "Your answer" : "Right answer"}
                </span>
              )}
              {isMistake && (
                <span className="ml-auto text-base whitespace-nowrap text-danger">Your answer</span>
              )}
            </li>
          );
        })}
      </ul>
      {given === null && <p className="text-muted">You chose "I don't know yet".</p>}
      <p>{question.explanation}</p>
    </li>
  );
}

function KnownLesson({ id, title }: { id: number; title: string }) {
  const [marked, setMarked] = useState(false);
  const marking = useSubmit(async () => {
    await saveProgress(id, { completed: true });
    setMarked(true);
  });
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3">
      <Link to={`/lessons/${id}`} className="font-medium hover:text-accent">
        {title}
      </Link>
      <Button
        variant="secondary"
        busy={marking.busy}
        disabled={marked}
        onClick={() => void marking.run()}
        aria-label={marked ? undefined : `Mark ${title} as completed`}
      >
        {marked ? "Completed" : "Mark as completed"}
      </Button>
      {marking.error && <Notice tone="error">{marking.error.message}</Notice>}
    </li>
  );
}

/** The lessons behind the questions, split by whether every answer on them was right. */
function lessonsOf(test: Test) {
  const lessons = new Map<number, { id: number; title: string; isKnown: boolean }>();
  test.questions.forEach(({ lesson_id: id, lesson_title: title, correct }, index) => {
    if (id === undefined || title === undefined) return;
    const isKnown = test.answers[index] === correct && (lessons.get(id)?.isKnown ?? true);
    lessons.set(id, { id, title, isKnown });
  });
  const all = [...lessons.values()];
  return { known: all.filter(({ isKnown }) => isKnown), weak: all.filter(({ isKnown }) => !isKnown) };
}

/** The score, what to study because of it, and every answer explained. */
export function TestResult({ test, result }: { test: Test; result: Result }) {
  const { known, weak } = lessonsOf(test);
  const isStart = test.kind === "start";
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The result takes the place of the last question without a page load, so it is read out.
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-12 px-5 py-8 sm:px-10">
      <section className="relative isolate overflow-hidden rounded-panel border border-line bg-sky">
        <img
          src={desk}
          alt=""
          className="absolute inset-y-0 right-0 -z-10 h-full w-1/2 object-cover object-[42%_50%] [mask-image:linear-gradient(to_right,transparent,black_35%)] max-md:hidden"
        />
        <div className="grid gap-6 p-6 sm:p-9 md:w-[58%]">
          <div>
            <p className="text-lg">
              {isStart ? "What you know already: " : ""}
              {subjectOf(test)}
            </p>
            <h1 ref={heading} tabIndex={-1} className="text-5xl leading-tight outline-none sm:text-6xl">
              {result.correct} of {result.total} right
            </h1>
            <p className="mt-2 text-xl">{verdict(result)}</p>
          </div>
          <Bars levels={result.levels} before={test.starting_test} />
          <div>
            <ButtonLink to={homeOf(test)}>
              {test.lesson ? "Back to the lesson" : "Go to the path"}
            </ButtonLink>
          </div>
        </div>
      </section>

      {result.weak_points.length > 0 && (
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 className="text-4xl leading-tight">
              {isStart ? "What to learn" : "Your weak points, and what to study"}
            </h2>
            {result.has_notes_pdf && (
              <PdfLinks url={markedNotesPdf(test.id)} label="Open the marked notes (PDF)" />
            )}
          </div>
          <ol className="grid gap-4">
            {result.weak_points.map((point) => (
              <WeakPointItem
                key={`${point.lesson_id}-${point.topic}`}
                point={point}
                youtubeId={result.youtube_id}
                isStart={isStart}
              />
            ))}
          </ol>
        </section>
      )}

      {/* Tests from before weak points were named still say which lessons to go over. */}
      {result.weak_points.length === 0 && weak.length > 0 && (
        <section>
          <h2 className="mb-4 text-4xl leading-tight">
            {isStart ? "Learn these" : "Work on these next"}
          </h2>
          <ul>
            {weak.map(({ id, title }) => (
              <li
                key={id}
                className="flex items-center justify-between gap-4 border-t border-line py-3"
              >
                <span className="font-medium">{title}</span>
                <ButtonLink to={`/lessons/${id}`} aria-label={`Open the lesson ${title}`}>
                  {isStart ? "Learn" : "Review"}
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isStart && known.length > 0 && (
        <section>
          <h2 className="text-4xl leading-tight">You had these right</h2>
          <p className="mt-1 mb-4 text-muted">
            If you already know them well, mark them as completed to skip them.
          </p>
          <ul>
            {known.map(({ id, title }) => (
              <KnownLesson key={id} id={id} title={title} />
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-5 text-4xl leading-tight">Every question, explained</h2>
        <ol className="grid gap-4">
          {test.questions.map((question, index) => (
            <Review
              key={question.prompt}
              question={question}
              given={test.answers[index] ?? null}
              number={index + 1}
            />
          ))}
        </ol>
      </section>
      <p className="text-base text-muted">
        Questions, explanations and study advice come from AI and can be wrong.
      </p>
    </div>
  );
}
