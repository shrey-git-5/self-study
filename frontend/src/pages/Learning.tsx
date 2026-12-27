import { useCallback, useState } from "react";
import { Link } from "react-router";

import type { Page as ResultPage } from "../api/auth";
import { deleteGoal, type Goal, isWorking, listGoals } from "../api/learning";
import { useLoaded } from "../auth/useLoaded";
import { BookStack } from "../components/BookStack";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { ConfirmButton } from "../components/ConfirmButton";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { EXAMPLES } from "../landing/examples";
import { duration, plural } from "../learning/format";
import { summarise } from "../learning/order";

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
    <li className="group relative flex flex-col">
      <div className="flex h-56 items-end overflow-hidden rounded-t-[3px] border-b-8 border-accent bg-lamplight px-[14%] group-hover:bg-wall">
        <div className="w-full">
          {path && <BookStack modules={path.modules} height={165} />}
        </div>
      </div>
      <div className="flex items-start justify-between gap-6 pt-4">
        <div className="min-w-0">
          <h2 className="text-3xl leading-tight">
            {/* The whole tile opens the path. Delete stays above it. */}
            <Link to={to} className="after:absolute after:inset-0">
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
    </li>
  );
}

export function Learning() {
  // A new object, even with the same page, loads the list again.
  const [query, setQuery] = useState({ page: 1 });
  const load = useCallback(() => listGoals(query.page), [query]);
  const showPage = (page: number) => setQuery({ page });
  const { data, error } = useLoaded<ResultPage<Goal>>(load);

  function onDeleted() {
    const wasLastRow = data?.results.length === 1 && query.page > 1;
    showPage(wasLastRow ? query.page - 1 : query.page);
  }

  if (data?.count === 0) {
    return (
      <Page
        title="What do you want to learn?"
        intro={<p>Describe a goal and you will get an ordered path of modules and lessons to review.</p>}
        actions={<ButtonLink to="/goals/new">Set your first goal</ButtonLink>}
        picture={<BookStack modules={summarise(EXAMPLES[0].modules)} height={200} />}
      >
        <ol className="grid gap-x-12 gap-y-8 md:grid-cols-3">
          {FIRST_STEPS.map(({ title, detail }) => (
            <li key={title}>
              <h2 className="text-2xl leading-tight">{title}</h2>
              <p className="mt-1">{detail}</p>
            </li>
          ))}
        </ol>
      </Page>
    );
  }

  return (
    <Page title="Your learning" actions={<ButtonLink to="/goals/new">New goal</ButtonLink>}>
      {error && <Notice tone="error">{error}</Notice>}
      {!data && !error && <p className="text-muted">Loading</p>}
      <ul className="grid gap-x-12 gap-y-14 md:grid-cols-2">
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
