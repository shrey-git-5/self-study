import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";

import { isWorking } from "../api/learning";
import {
  getTest,
  openLessonTest,
  openPathTest,
  saveProgress,
  sendAnswers,
  type Test,
  type TestQuestion,
} from "../api/study";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { Icon } from "../components/Icon";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { Progress } from "../components/Progress";
import desk from "../art/scenes/desk.webp";
import { usePolled } from "../learning/usePolled";

const isBeingWritten = (test: Test) => isWorking(test.job);
const homeOf = (test: Test) =>
  test.lesson ? `/lessons/${test.lesson}` : `/paths/${test.path}`;
const subjectOf = (test: Test) => test.lesson_title ?? test.path_title;

function Questions({ test, onDone }: { test: Test; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  // Undefined until answered. Null means "I don't know yet".
  const [answers, setAnswers] = useState<(number | null | undefined)[]>(() =>
    test.questions.map(() => undefined),
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const sending = useSubmit(async () => {
    await sendAnswers(test.id, answers.map((answer) => answer ?? null));
    onDone();
  });
  const question = test.questions[index];
  const given = answers[index];
  const isLast = index === test.questions.length - 1;
  if (!question) return null;

  const goTo = (next: number) => {
    setIndex(next);
    heading.current?.focus();
  };
  const options: { label: string; value: number | null }[] = [
    ...question.options.map((label, value) => ({ label, value })),
    { label: "I don't know yet", value: null },
  ];
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-8 px-5 py-10 sm:py-16">
      <div className="flex items-center gap-5">
        <span className="whitespace-nowrap tabular-nums">
          {index + 1} of {test.questions.length}
        </span>
        <Progress share={(index + 1) / test.questions.length} className="flex-1" />
        <Link to={homeOf(test)} className="text-accent underline underline-offset-4">
          Leave the test
        </Link>
      </div>
      <form
        className="grid gap-8"
        onSubmit={(event) => {
          event.preventDefault();
          if (isLast) void sending.run();
          else goTo(index + 1);
        }}
      >
        <fieldset key={index} className="grid animate-rise gap-3">
          <legend className="mb-7">
            <h1
              ref={heading}
              tabIndex={-1}
              className="text-3xl leading-snug outline-none sm:text-4xl"
            >
              {question.prompt}
            </h1>
          </legend>
          {options.map(({ label, value }) => (
            <label
              key={value}
              className="flex min-h-15 cursor-pointer items-center gap-4 rounded-control border border-line bg-card px-5 py-3 text-lg hover:border-accent has-checked:border-accent has-checked:bg-sage has-focus-visible:outline-3 has-focus-visible:outline-amber-ink"
            >
              <input
                type="radio"
                name="answer"
                required
                checked={given === value}
                onChange={() => setAnswers(answers.with(index, value))}
                className="size-5 shrink-0 accent-accent outline-none"
              />
              {label}
            </label>
          ))}
        </fieldset>
        {sending.error && <Notice tone="error">{sending.error.message}</Notice>}
        <div className="flex gap-3">
          <Button
            type="submit"
            busy={sending.busy}
            disabled={given === undefined}
            className="min-h-13 px-10 text-lg"
          >
            {isLast ? "Finish" : "Next"}
          </Button>
          {index > 0 && (
            <Button variant="secondary" className="min-h-13 px-6" onClick={() => goTo(index - 1)}>
              Back
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function Scores({ test }: { test: Test }) {
  const count = test.questions.length;
  const before = test.starting_test;
  const rows = [
    ...(before
      ? [{ label: "Before", right: before.correct_count ?? 0, of: before.question_count, bar: "bg-control" }]
      : []),
    { label: before ? "Now" : "Right", right: test.correct_count ?? 0, of: count, bar: "bg-accent" },
  ];
  return (
    <dl className="grid gap-3">
      {rows.map(({ label, right, of, bar }) => (
        <div key={label} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-4 text-lg">
          <dt>{label}</dt>
          <div className="h-4 overflow-hidden rounded-full bg-sage" aria-hidden="true">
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

function Review({ question, given, number }: { question: TestQuestion; given: number | null; number: number }) {
  const isRight = given === question.correct;
  return (
    <li className="grid gap-3 rounded-panel border border-line bg-card p-5 sm:p-6">
      <h3 className="text-lg font-semibold">
        {number}. {question.prompt}
      </h3>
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

function Result({ test }: { test: Test }) {
  const { known, weak } = lessonsOf(test);
  const isStart = test.kind === "start";
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-10">
      <section className="relative isolate mb-8 overflow-hidden rounded-panel border border-line bg-sky">
        <img
          src={desk}
          alt=""
          className="absolute inset-y-0 right-0 -z-10 h-full w-1/2 object-cover object-[42%_50%] [mask-image:linear-gradient(to_right,transparent,black_35%)] max-md:hidden"
        />
        <div className="grid gap-5 p-6 sm:p-9 md:w-[56%]">
          <div>
            <p className="text-lg">{subjectOf(test)}</p>
            <h1 className="text-4xl leading-tight sm:text-5xl">
              {isStart ? "What you know already" : "What you know now"}
            </h1>
          </div>
          <Scores test={test} />
          <div className="flex flex-wrap gap-3">
            <ButtonLink to={homeOf(test)}>
              {test.lesson ? "Back to the lesson" : "Go to the path"}
            </ButtonLink>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_24rem]">
        <section className="min-w-0">
          <h2 className="mb-4 text-3xl">Every question, explained</h2>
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
        <aside className="grid gap-6 max-lg:-order-1">
          {weak.length > 0 && (
            <section className="rounded-panel border border-line bg-card p-5">
              <h2 className="mb-3 text-3xl leading-tight">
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
          {weak.length === 0 && (
            <p className="rounded-panel bg-sage p-5 text-lg">Everything right. Go on to the next one.</p>
          )}
          {isStart && known.length > 0 && (
            <section className="rounded-panel border border-line bg-card p-5">
              <h2 className="text-2xl leading-tight">You had these right</h2>
              <p className="mt-1 mb-3 text-base text-muted">
                If you already know them well, mark them as completed to skip them.
              </p>
              <ul>
                {known.map(({ id, title }) => (
                  <KnownLesson key={id} id={id} title={title} />
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
      <p className="mt-8 text-base text-muted">
        Questions and explanations come from AI and can be wrong.
      </p>
    </div>
  );
}

function BeingWritten({ test, reload }: { test: Test; reload: () => void }) {
  const navigate = useNavigate();
  const retrying = useSubmit(async () => {
    const next = await (test.lesson
      ? openLessonTest(test.lesson)
      : openPathTest(test.path, test.kind === "start" ? "start" : "final"));
    if (next.id === test.id) reload();
    else await navigate(`/tests/${next.id}`, { replace: true });
  });
  return (
    <Page title={test.lesson ? "Your test" : test.kind === "start" ? "Test what I know" : "Test what I know now"}>
      <div className="grid max-w-xl justify-items-start gap-5">
        {isBeingWritten(test) ? (
          <output className="grid gap-5 text-lg">
            Writing your questions on {subjectOf(test)}. This takes less than a minute.
            <span className="h-2 w-64 max-w-full animate-pulse rounded-full bg-accent" />
          </output>
        ) : (
          <>
            <Notice tone="error">
              {retrying.error?.message || test.job?.error || "The questions are not written yet."}
            </Notice>
            <Button busy={retrying.busy} onClick={() => void retrying.run()}>
              Try again
            </Button>
          </>
        )}
        <ButtonLink variant="text" to={homeOf(test)}>
          Go back
        </ButtonLink>
      </div>
    </Page>
  );
}

export function TakeTest() {
  const { id } = useParams();
  return <LoadedTest key={id} id={Number(id)} />;
}

function LoadedTest({ id }: { id: number }) {
  const load = useCallback(() => getTest(id), [id]);
  const { data: test, error, reload } = usePolled(load, isBeingWritten);
  const title = test && subjectOf(test);
  useEffect(() => {
    if (title) document.title = `Test: ${title} · Self Study`;
  }, [title]);

  if (error?.status === 404) return <Navigate to="/tests" replace />;
  if (!test) {
    return (
      <Page title="Your test">
        {error ? (
          <Notice tone="error">{error.message}</Notice>
        ) : (
          <p className="text-muted">Loading</p>
        )}
      </Page>
    );
  }
  if (test.submitted_at) return <Result test={test} />;
  if (test.questions.length) return <Questions test={test} onDone={reload} />;
  return <BeingWritten test={test} reload={reload} />;
}
