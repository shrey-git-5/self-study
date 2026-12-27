import { useCallback, useState } from "react";
import { Link } from "react-router";

import type { Page as ResultPage } from "../api/auth";
import { deleteGoal, type Goal, isWorking, listGoals } from "../api/learning";
import { useLoaded } from "../auth/useLoaded";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { ConfirmButton } from "../components/ConfirmButton";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { duration, plural } from "../learning/format";

function describe(goal: Goal): { to: string; title: string; detail: string } {
  const path = goal.paths.find(({ status }) => status === "active") ?? goal.paths[0];
  const own = `/goals/${goal.id}`;
  if (path) {
    const size = `${plural(path.module_count, "module")}, ${duration(path.total_minutes)}`;
    const state = path.status === "draft" ? "Draft to review. " : "";
    return { to: `/paths/${path.id}`, title: path.title, detail: `${state}${size}` };
  }
  if (isWorking(goal.latest_job)) {
    return { to: own, title: goal.statement, detail: "The path is being prepared" };
  }
  const detail = goal.latest_job?.status === "failed" ? "The path could not be made" : "No path yet";
  return { to: own, title: goal.statement, detail };
}

function GoalRow({ goal, onDeleted }: { goal: Goal; onDeleted: () => void }) {
  const { to, title, detail } = describe(goal);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line py-5">
      <div className="min-w-0">
        <Link to={to} className="text-lg font-medium hover:text-accent">
          {title}
        </Link>
        <p className="text-sm text-muted">{detail}</p>
        {title !== goal.statement && <p className="mt-1 text-sm text-muted">Goal: {goal.statement}</p>}
      </div>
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
        intro="Describe a goal and you will get an ordered path of modules and lessons to review."
      >
        <ButtonLink to="/goals/new">Set your first goal</ButtonLink>
      </Page>
    );
  }

  return (
    <Page title="Learning" actions={<ButtonLink to="/goals/new">New goal</ButtonLink>}>
      {error && <Notice tone="error">{error}</Notice>}
      {!data && !error && <p className="text-muted">Loading</p>}
      <ul>
        {data?.results.map((goal) => (
          <GoalRow key={goal.id} goal={goal} onDeleted={onDeleted} />
        ))}
      </ul>
      {data && (data.next || data.previous) && (
        <div className="mt-6 flex gap-3">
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
