import { useEffect, useState } from "react";

import { ApiError } from "../api/client";
import { getGoal, type Goal, isWorking } from "../api/learning";

const POLL_MS = 2000;

/** Loads one goal, and keeps checking it while its path is being generated. */
export function useGoal(goalId: number) {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  // A new object, even with the same id, loads the goal again.
  const [query, setQuery] = useState({ id: goalId });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current = true;
    async function check() {
      try {
        const next = await getGoal(query.id);
        if (!current) return;
        setGoal(next);
        setError(null);
        if (isWorking(next.latest_job)) timer = setTimeout(() => void check(), POLL_MS);
      } catch (caught) {
        if (!current || !(caught instanceof ApiError)) return;
        setError(caught);
        // A short outage should not end the wait.
        if (caught.status === 0 || caught.status >= 500) {
          timer = setTimeout(() => void check(), POLL_MS * 3);
        }
      }
    }
    void check();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  return { goal, error, reload: () => setQuery({ id: goalId }) };
}
