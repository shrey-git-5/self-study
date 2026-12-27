import { useEffect, useState } from "react";
import { Navigate, useLocation, useParams } from "react-router";

import courtyard from "../art/scenes/library.webp";
import { generatePath, type Goal, isWorking } from "../api/learning";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { useGoal } from "../learning/useGoal";

const SLOW_QUEUE_MS = 20_000;

/** Blank cards set down one after another across the courtyard, while there is no real path to show. */
function SteppingCards() {
  return (
    <div
      className="relative isolate overflow-hidden rounded-panel bg-sky px-5 py-10 sm:px-10 sm:py-14"
      aria-hidden="true"
    >
      <img src={courtyard} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4 sm:gap-5">
        {["", "sm:mb-8", "sm:mb-16", "sm:mb-24"].map((height, index) => (
          <div
            key={height}
            className={`grid min-h-32 animate-lay content-start gap-3 rounded-panel bg-card p-4 shadow-[0_12px_28px_rgb(37_54_43/0.16)] sm:min-h-40 ${height}`}
            style={{ animationDelay: `${index * 0.5}s` }}
          >
            <span className="grid size-9 place-items-center rounded-full bg-sage font-display text-lg">
              {index + 1}
            </span>
            <span className="h-2.5 w-4/5 rounded-full bg-line" />
            <span className="h-2.5 w-3/5 rounded-full bg-line" />
          </div>
        ))}
      </div>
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
    <output className="grid gap-6">
      <SteppingCards />
      <p className="text-lg">
        Choosing the lessons and putting them in order for {goal.statement}. This can take a minute
        or two, and you can leave this page.
      </p>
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

  const working = isWorking(goal?.latest_job ?? null);
  // Only a path that was planned while this page was open arrives with its lessons rising in.
  const [watched, setWatched] = useState(false);
  if (working && !watched) setWatched(true);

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
  const failure = starting.error?.message ?? problem ?? (job?.status === "failed" ? job.error : null);
  const path = goal.paths.find(({ status }) => status === "draft") ?? goal.paths[0];
  if (path && !working && !failure) {
    return (
      <Navigate to={`/paths/${path.id}`} state={{ fresh: watched }} replace />
    );
  }

  return (
    <Page title={working ? "Planning your path" : goal.statement}>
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
