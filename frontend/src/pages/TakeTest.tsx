import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";

import { isWorking, PATH_LEVELS } from "../api/learning";
import {
  getTest,
  openLessonTest,
  openPathTest,
  sendAnswers,
  type Test,
  type TestQuestion,
} from "../api/study";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { Progress } from "../components/Progress";
import { usePolled } from "../learning/usePolled";
import { homeOf, LEVEL_ORDER, subjectOf } from "../study/tests";
import { TestResult } from "../study/TestResult";

const isBeingWritten = (test: Test) => isWorking(test.job);

/** Where the learner is among Basic, Medium and Advanced. */
function LevelSteps({ questions, index }: { questions: TestQuestion[]; index: number }) {
  const current = questions[index]?.level;
  if (!current) return null;
  return (
    <ol className="grid grid-cols-3 gap-3">
      {LEVEL_ORDER.filter((level) => questions.some((question) => question.level === level)).map(
        (level) => {
          const own = questions.flatMap((question, place) => (question.level === level ? [place] : []));
          const passed = own.filter((place) => place <= index).length;
          return (
            <li key={level} aria-current={level === current ? "step" : undefined} className="grid content-start gap-2">
              <Progress share={passed / own.length} />
              <span className={level === current ? "font-semibold" : "text-muted"}>
                {PATH_LEVELS[level]}
              </span>
            </li>
          );
        },
      )}
    </ol>
  );
}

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
        {!question.level && (
          <Progress share={(index + 1) / test.questions.length} className="flex-1" />
        )}
        <Link to={homeOf(test)} className="ml-auto text-accent underline underline-offset-4">
          Leave the test
        </Link>
      </div>
      <LevelSteps questions={test.questions} index={index} />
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
  if (test.result) return <TestResult test={test} result={test.result} />;
  if (test.questions.length) return <Questions test={test} onDone={reload} />;
  return <BeingWritten test={test} reload={reload} />;
}
