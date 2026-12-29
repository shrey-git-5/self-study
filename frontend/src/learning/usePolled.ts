import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "../api/client";

const POLL_MS = 2000;

/**
 * Loads something and keeps checking it while background work on it is running. Both functions
 * must keep their identity between renders.
 */
export function usePolled<T>(load: () => Promise<T>, isBusy: (data: T) => boolean) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const checkNow = useRef(() => {});

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Only the newest check counts, so that a reload replaces the one before.
    let newest = 0;
    async function check() {
      const own = ++newest;
      clearTimeout(timer);
      try {
        const next = await load();
        if (own !== newest) return;
        setData(next);
        setError(null);
        if (isBusy(next)) timer = setTimeout(() => void check(), POLL_MS);
      } catch (caught) {
        if (own !== newest || !(caught instanceof ApiError)) return;
        setError(caught);
        // A short outage should not end the wait.
        if (caught.status === 0 || caught.status >= 500) {
          timer = setTimeout(() => void check(), POLL_MS * 3);
        }
      }
    }
    checkNow.current = () => void check();
    void check();
    return () => {
      newest = -1;
      clearTimeout(timer);
    };
  }, [load, isBusy]);

  const reload = useCallback(() => checkNow.current(), []);
  return { data, error, reload };
}
