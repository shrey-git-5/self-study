import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react";

import { type AuthState, getSession } from "../api/auth";
import { FullPageMessage } from "../components/FullPageMessage";

interface SessionContextValue extends AuthState {
  /** Shown on the sign-in page until the next change of state. */
  notice: string | null;
  update: (state: AuthState, notice?: string) => void;
  refresh: () => Promise<AuthState>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(AuthState & { notice: string | null }) | null>(null);
  const [failed, setFailed] = useState(false);

  const update = useCallback((next: AuthState, notice?: string) => {
    setState({ ...next, notice: notice ?? null });
    setFailed(false);
  }, []);

  const refresh = useCallback(async () => {
    const next = await getSession();
    update(next);
    return next;
  }, [update]);

  useEffect(() => {
    getSession().then(update, () => setFailed(true));
  }, [update]);

  const value = useMemo(
    () => (state ? { ...state, update, refresh } : null),
    [state, update, refresh],
  );

  if (failed) {
    return (
      <FullPageMessage
        title="Self Study is not responding"
        detail="The server could not be reached."
        action={{ label: "Try again", onSelect: () => void refresh().catch(() => setFailed(true)) }}
      />
    );
  }
  if (!value) return <FullPageMessage title="Loading" />;
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const value = use(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider.");
  return value;
}
