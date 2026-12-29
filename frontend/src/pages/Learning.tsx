import { useCallback, useState } from "react";
import { Link, Navigate } from "react-router";

import type { Page as ResultPage } from "../api/auth";
import {
  deleteGoal,
  getProfile,
  type Goal,
  isWorking,
  listGoals,
  type PathSummary,
} from "../api/learning";
import { useLoaded } from "../auth/useLoaded";
import { ButtonLink } from "../components/ButtonLink";
import { ConfirmButton } from "../components/ConfirmButton";
import { GoArrow } from "../components/GoArrow";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { Pages } from "../components/Pages";
import { Progress } from "../components/Progress";
import { StartTopic } from "../components/StartTopic";
import desk from "../art/scenes/desk.webp";
import { pictureOf } from "../learning/areas";
import { duration, plural } from "../learning/format";

const currentPath = (goal: Goal) =>
  goal.paths.find(({ status }) => status === "active") ?? goal.paths[0];

const doneOf = ({ completed_count, lesson_count }: PathSummary) =>
  `${completed_count} of ${plural(lesson_count, "lesson")} done`;

/** The path to go on with: the one studied last, or else the newest. */
function pathToContinue(goals: Goal[]) {
  const started = goals.flatMap((goal) => {
    const path = currentPath(goal);
    return path ? [{ goal, path }] : [];
  });
  return started.reduce<(typeof started)[number] | undefined>(
    (best, item) =>
      best && (best.path.opened_at ?? "") >= (item.path.opened_at ?? "") ? best : item,
    undefined,
  );
}

function Continue({ goal, path }: { goal: Goal; path: PathSummary }) {
  const next = path.next_lesson;
  return (
    <section className="grid overflow-hidden rounded-panel border border-line bg-card md:grid-cols-[1.15fr_1fr]">
      <div className="relative min-h-52 bg-picture md:min-h-76">
        <img src={pictureOf(goal.area)} alt="" className="absolute inset-0 size-full object-cover" />
      </div>
      <div className="grid content-center gap-3 p-6 sm:p-9">
        <h2 className="text-3xl leading-tight sm:text-4xl">{path.title}</h2>
        <p className="text-lg">
          {next ? `Next lesson: ${next.title}` : "You have completed every lesson."}
        </p>
        <div className="mt-1 grid max-w-xs gap-2">
          <Progress share={path.lesson_count ? path.completed_count / path.lesson_count : 0} />
          <p className="text-base text-muted">{doneOf(path)}</p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
          <ButtonLink
            to={next ? `/lessons/${next.id}` : `/paths/${path.id}`}
            className="min-h-13 px-9 text-lg"
          >
            {!next ? "Open the path" : path.completed_count || path.opened_at ? "Continue" : "Start"}
          </ButtonLink>
          {next && (
            <ButtonLink variant="text" to={`/paths/${path.id}`}>
              See the whole path
            </ButtonLink>
          )}
        </div>
      </div>
    </section>
  );
}

function describe(goal: Goal) {
  const path = currentPath(goal);
  if (path) {
    return {
      to: `/paths/${path.id}`,
      title: path.title,
      detail: `${doneOf(path)}, ${duration(path.total_minutes)}`,
    };
  }
  const to = `/goals/${goal.id}`;
  if (isWorking(goal.latest_job)) {
    return { to, title: goal.statement, detail: "The path is being prepared" };
  }
  const detail = goal.latest_job?.status === "failed" ? "The path could not be made" : "No path yet";
  return { to, title: goal.statement, detail };
}

function GoalCard({ goal, onDeleted }: { goal: Goal; onDeleted: () => void }) {
  const { to, title, detail } = describe(goal);
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-panel border border-line bg-card transition-[border-color,box-shadow] hover:border-control hover:shadow-[0_12px_28px_rgb(37_54_43/0.1)]">
      <div className="overflow-hidden bg-picture">
        <img
          src={pictureOf(goal.area)}
          alt=""
          loading="lazy"
          className="aspect-16/9 w-full object-cover transition-[scale] duration-500 group-hover:scale-104"
        />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-display text-2xl leading-tight font-medium">
            {/* The whole card opens the path. Delete stays above it. */}
            <Link to={to} className="after:absolute after:inset-0">
              {title}
            </Link>
          </h3>
          <GoArrow />
        </div>
        <div className="mt-auto flex items-center justify-between gap-4">
          <p className="text-base text-muted">{detail}</p>
          <div className="relative z-10">
            <ConfirmButton
              variant="text"
              className="text-base"
              aria-label={`Delete ${title}`}
              question={`Delete "${goal.statement}"? Its path, notes and tests go with it and cannot be brought back.`}
              confirmLabel="Delete"
              onConfirm={async () => {
                await deleteGoal(goal.id);
                onDeleted();
              }}
            >
              Delete
            </ConfirmButton>
          </div>
        </div>
      </div>
    </li>
  );
}

function FirstPath({ unfinished }: { unfinished: boolean }) {
  return (
    <section className="grid overflow-hidden rounded-panel border border-line bg-card lg:grid-cols-2">
      <img src={desk} alt="" className="h-64 w-full object-cover object-[42%_50%] lg:h-full" />
      <div className="grid content-center gap-5 p-6 sm:p-10">
        <h2 className="text-3xl leading-tight sm:text-4xl">Start with anything.</h2>
        <p className="text-lg">
          Name a topic, and get lessons from basic to advanced. Every lesson has YouTube videos,
          a summary, notes, a helper for your questions and a test.
        </p>
        {unfinished ? (
          <div>
            <ButtonLink to="/welcome">Continue setting up</ButtonLink>
          </div>
        ) : (
          <StartTopic />
        )}
        <p>
          <Link to="/explore" className="text-accent underline underline-offset-4">
            Look through the topics
          </Link>
        </p>
      </div>
    </section>
  );
}

export function Learning() {
  // A new object, even with the same page, loads the list again.
  const [query, setQuery] = useState({ page: 1 });
  const load = useCallback(() => listGoals(query.page), [query]);
  const showPage = (page: number) => setQuery({ page });
  const { data, error } = useLoaded<ResultPage<Goal>>(load);
  const { data: profile, error: profileError } = useLoaded(getProfile);

  function onDeleted() {
    const wasLastRow = data?.results.length === 1 && query.page > 1;
    showPage(wasLastRow ? query.page - 1 : query.page);
  }

  const isNew = data?.count === 0;
  if (isNew && profile?.status === "open") return <Navigate to="/welcome" replace />;
  const current = data && query.page === 1 ? pathToContinue(data.results) : undefined;

  return (
    <Page title="What are we learning today?">
      {(error ?? profileError) && <Notice tone="error">{error ?? profileError}</Notice>}
      {!data && !error && <p className="text-muted">Loading</p>}
      {isNew && profile && <FirstPath unfinished={profile.status === "skipped"} />}
      {current && <Continue {...current} />}
      {data && data.count > 0 && (
        <>
          <section className="mt-12">
            <h2 className="mb-5 text-3xl leading-tight">Your paths</h2>
            <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {data.results.map((goal) => (
                <GoalCard key={goal.id} goal={goal} onDeleted={onDeleted} />
              ))}
            </ul>
            <Pages of={data} page={query.page} onPage={showPage} />
          </section>
          <section className="mt-14 max-w-3xl">
            <h2 className="mb-5 text-3xl leading-tight">Learn something new</h2>
            <StartTopic />
          </section>
        </>
      )}
    </Page>
  );
}
