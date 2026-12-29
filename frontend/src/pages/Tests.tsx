import { useCallback, useState } from "react";
import { Link } from "react-router";

import type { Page as ResultPage } from "../api/auth";
import { listTests, type TestKind, type TestSummary } from "../api/study";
import { useLoaded } from "../auth/useLoaded";
import { ButtonLink } from "../components/ButtonLink";
import { GoArrow } from "../components/GoArrow";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { Pages } from "../components/Pages";
import { Progress } from "../components/Progress";

const KINDS: Record<TestKind, string> = {
  lesson: "Lesson test",
  start: "Before the path",
  final: "Whole path",
};

/** Every finished test, newest first. */
export function Tests() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => listTests(page), [page]);
  const { data, error } = useLoaded<ResultPage<TestSummary>>(load);
  return (
    <Page title="Tests" intro="Your results, and what to go over again.">
      {error && <Notice tone="error">{error}</Notice>}
      {!data && !error && <p className="text-muted">Loading</p>}
      {data?.count === 0 && (
        <div className="grid max-w-xl justify-items-start gap-4 rounded-panel border border-line bg-card p-7">
          <h2 className="text-3xl leading-tight">No tests yet</h2>
          <p className="text-lg">
            Every lesson has a Test tab, with basic, medium and advanced questions. A path has a
            bigger test, before you start and at the end.
          </p>
          <ButtonLink to="/learning">Go to my learning</ButtonLink>
        </div>
      )}
      <ul className="grid gap-3">
        {data?.results.map((test) => (
          <li key={test.id}>
            <Link
              to={`/tests/${test.id}`}
              className="group grid grid-cols-[1fr_auto] items-center gap-x-8 gap-y-3 rounded-panel border border-line bg-card p-5 hover:border-control sm:grid-cols-[1fr_12rem_auto]"
            >
              <span>
                <span className="block font-display text-xl font-medium">
                  {test.lesson_title ?? test.path_title}
                </span>
                <span className="text-base text-muted">
                  {KINDS[test.kind]}
                  {test.submitted_at &&
                    `, ${new Date(test.submitted_at).toLocaleDateString(undefined, { dateStyle: "medium" })}`}
                </span>
              </span>
              <span className="grid gap-1.5 max-sm:order-1 max-sm:col-span-2">
                <span className="font-semibold tabular-nums">
                  {test.correct_count} of {test.question_count} right
                </span>
                <Progress share={(test.correct_count ?? 0) / test.question_count} />
              </span>
              <GoArrow />
            </Link>
          </li>
        ))}
      </ul>
      <Pages of={data} page={page} onPage={setPage} />
    </Page>
  );
}
