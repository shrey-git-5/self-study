import { useEffect, useState } from "react";
import { Navigate, useLocation, useParams } from "react-router";

import { generatePath, type Goal, isWorking } from "../api/learning";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { useGoal } from "../learning/useGoal";

const SLOW_QUEUE_MS = 20_000;

/** Lines being drawn one after another, while there is no real path to show. */
function Drafting() {
  return (
    <div className="grid max-w-md gap-3" aria-hidden="true">
      {["w-full bg-accent", "w-4/5 bg-amber", "w-3/5 bg-accent"].map((line, index) => (
        <span
          key={line}
          className={`h-2.5 origin-left animate-fill rounded-full ${line}`}
          style={{ animationDelay: `${index * 0.3}s` }}
        />
      ))}
    </div>
  );
}

function Working({ goal }: { goal: Goal }) {
  const [slow, setSlow] = useState(false);
  const queued = goal.latest_job?.status === "queued";
  useEffect(() => {
    if (!queued) return;
    const timer = setTimeout(() => setSlow(true), SLOW_QUEUE_MS);
    return () => clearTimeout(timer);
  }, [queued]);

  return (
    <output className="grid max-w-xl gap-6">
      <Drafting />
      <p className="text-lg">Planning your path. This can take a minute or two, and you can leave this page.</p>
      {queued && slow && (
        <p className="text-muted">
          Still waiting to start. If this continues, the server's background worker may not be
          running.
        </p>
      )}
    </output>
  );
}

/** Shown from the moment a path is asked for until there is one to open. */
export function GoalStatus() {
  const { id } = useParams();
  return <Status key={id} id={Number(id)} />;
}

function Status({ id }: { id: number }) {
  const { goal, error, reload } = useGoal(id);
  const location = useLocation();
  const [problem, setProblem] = useState<string | undefined>(location.state?.problem);
  const starting = useSubmit(async () => {
    setProblem(undefined);
    await generatePath(id);
    reload();
  });

  if (error?.status === 404) return <Navigate to="/learning" replace />;
  if (!goal) {
    return (
      <Page title="Your goal">
        {error ? (
          <Notice tone="error">{error.message}</Notice>
        ) : (
          <p className="text-muted">Loading</p>
        )}
      </Page>
    );
  }

  const job = goal.latest_job;
  const working = isWorking(job);
  const failure = starting.error?.message ?? problem ?? (job?.status === "failed" ? job.error : null);
  const path = goal.paths.find(({ status }) => status === "draft") ?? goal.paths[0];
  if (path && !working && !failure) return <Navigate to={`/paths/${path.id}`} replace />;

  return (
    <Page title={goal.statement}>
      {working ? (
        <Working goal={goal} />
      ) : (
        <div className="grid max-w-xl gap-5">
          {failure && <Notice tone="error">{failure}</Notice>}
          <div className="flex flex-wrap gap-3">
            <Button busy={starting.busy} onClick={() => void starting.run()}>
              {failure ? "Try again" : "Create the path"}
            </Button>
            {path ? (
              <ButtonLink variant="secondary" to={`/paths/${path.id}`}>
                Back to the path
              </ButtonLink>
            ) : (
              <ButtonLink variant="secondary" to="/goals/new">
                Choose a different topic
              </ButtonLink>
            )}
          </div>
        </div>
      )}
    </Page>
  );
}
