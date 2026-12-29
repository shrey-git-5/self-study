import { useEffect, useState } from "react";

import type { ApiError } from "../api/client";
import { useSession } from "./session";

/** Loads data when the page opens. `load` must keep its identity between renders. */
export function useLoaded<T>(load: () => Promise<T>) {
  const { refresh } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    load().then(
      (value) => {
        if (!current) return;
        setData(value);
        setError(null);
      },
      (caught: ApiError) => {
        if (!current) return;
        setError(caught.message);
        // The session may have been ended from another browser.
        if (caught.status === 401 || caught.status === 403) refresh().catch(() => undefined);
      },
    );
    return () => {
      current = false;
    };
  }, [load, refresh]);

  return { data, setData, error };
}
