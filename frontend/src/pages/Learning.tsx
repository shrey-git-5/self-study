import { useCallback, useState } from "react";
import { Link, Navigate } from "react-router";

import type { Page as ResultPage } from "../api/auth";
import {
  deleteGoal,
  getProfile,
  type Goal,
  isWorking,
  listGoals,
} from "../api/learning";
import { useLoaded } from "../auth/useLoaded";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { ConfirmButton } from "../components/ConfirmButton";
import { Courtyard } from "../components/Courtyard";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { duration, plural } from "../learning/format";
import { PathBar } from "../learning/PathBar";

const FIRST_STEPS = [
  { title: "Say where you are", detail: "Your goal, your level now and the minutes you have each day." },
  { title: "Review the draft", detail: "Change the order, remove what you know and add what is missing." },
  { title: "Follow the dates", detail: "See what to study each day and when you would finish." },
];

function describe(goal: Goal) {
  const path = goal.paths.find(({ status }) => status === "active") ?? goal.paths[0];
  const own = `/goals/${goal.id}`;
  if (path) {
    const size = `${plural(path.modules.length, "module")}, ${duration(path.total_minutes)}`;
    const state = path.status === "draft" ? "Draft to review. " : "";
    return { path, to: `/paths/${path.id}`, title: path.title, detail: `${state}${size}` };
  }
  if (isWorking(goal.latest_job)) {
    return { to: own, title: goal.statement, detail: "The path is being prepared" };
  }
  const detail = goal.latest_job?.status === "failed" ? "The path could not be made" : "No path yet";
  return { to: own, title: goal.statement, detail };
}

function GoalItem({ goal, onDeleted }: { goal: Goal; onDeleted: () => void }) {
  const { path, to, title, detail } = describe(goal);
  return (
    <li className="relative flex flex-col justify-between gap-8 rounded-panel border border-line bg-card p-6 transition-colors hover:border-control">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h2 className="text-2xl leading-tight">
            {/* The whole tile opens the path. Delete stays above it. */}
            <Link to={to} className="after:absolute after:inset-0 after:rounded-panel">
              {title}
            </Link>
          </h2>
          {title !== goal.statement && <p className="mt-1">{goal.statement}</p>}
          <p className="mt-1 text-muted">{detail}</p>
        </div>
        <div className="relative z-10">
          <ConfirmButton
            variant="text"
            aria-label={`Delete ${title}`}
            question={`Delete "${goal.statement}"? Its path goes with it and cannot be brought back.`}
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
      {path && <PathBar modules={path.modules} />}
    </li>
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

  if (data?.count === 0 && profile) {
    if (profile.status === "open") return <Navigate to="/welcome" replace />;
    const unfinished = profile.status === "skipped";
    return (
      <Page title="Your study space">
        <section className="relative isolate mb-12 grid content-center gap-5 overflow-hidden rounded-panel bg-sky px-6 pt-8 pb-56 sm:min-h-88 sm:px-10 sm:pb-8">
          <Courtyard className="absolute right-0 bottom-0 -z-10 h-52 w-full [mask-image:linear-gradient(transparent,black_30%)] sm:h-full sm:w-[62%] sm:[mask-image:linear-gradient(to_right,transparent,black_35%)]" />
          <h2 className="max-w-sm text-4xl leading-tight sm:text-5xl">What do you want to learn?</h2>
          <p className="max-w-xs text-lg">Name a topic and get an ordered path to review.</p>
          <div>
            <ButtonLink to={unfinished ? "/welcome" : "/goals/new"}>
                {unfinished ? "Continue setting up" : "Create my first path"}
              </ButtonLink>
          </div>
        </section>
        <ol className="grid gap-x-12 gap-y-8 md:grid-cols-3">
          {FIRST_STEPS.map(({ title, detail }) => (
            <li key={title}>
              <h3 className="font-display text-2xl leading-tight font-medium">{title}</h3>
              <p className="mt-1 text-muted">{detail}</p>
            </li>
          ))}
        </ol>
      </Page>
    );
  }

  return (
    <Page title="My learning" actions={<ButtonLink to="/goals/new">New path</ButtonLink>}>
      {(error ?? profileError) && <Notice tone="error">{error ?? profileError}</Notice>}
      {!data && !error && <p className="text-muted">Loading</p>}
      <ul className="grid gap-6 md:grid-cols-2">
        {data?.results.map((goal) => (
          <GoalItem key={goal.id} goal={goal} onDeleted={onDeleted} />
        ))}
      </ul>
      {data && (data.next || data.previous) && (
        <div className="mt-12 flex gap-3">
          <Button variant="secondary" disabled={!data.previous} onClick={() => showPage(query.page - 1)}>
            Newer
          </Button>
          <Button variant="secondary" disabled={!data.next} onClick={() => showPage(query.page + 1)}>
            Older
          </Button>
        </div>
      )}
    </Page>
  );
}
