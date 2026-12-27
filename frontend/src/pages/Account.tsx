import { type ReactNode, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import {
  type ActiveSession,
  type ConnectedAccount,
  continueWithGoogle,
  disconnectAccount,
  endSession,
  listConnectedAccounts,
  listSecurityEvents,
  listSessions,
  type Page,
  type SecurityEvent,
  signOut,
  type User,
} from "../api/auth";
import { ApiError } from "../api/client";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { useGoogleAvailability } from "../components/GoogleButton";
import { Notice } from "../components/Notice";
import { describeBrowser } from "./describeBrowser";

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function useLoaded<T>(load: () => Promise<T>) {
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

interface SectionProps {
  title: string;
  error: string | null;
  loading: boolean;
  children: ReactNode;
}

function Section({ title, error, loading, children }: SectionProps) {
  return (
    <section className="grid gap-4 border-t border-line py-8 md:grid-cols-[12rem_1fr]">
      <h2 className="font-semibold">{title}</h2>
      <div className="grid gap-4" aria-busy={loading && !error}>
        {error && <Notice tone="error">{error}</Notice>}
        {loading ? !error && <p className="text-muted">Loading</p> : children}
      </div>
    </section>
  );
}

function SignInMethods({ user }: { user: User }) {
  const availability = useGoogleAvailability();
  const [params] = useSearchParams();
  const { data, setData, error } = useLoaded<ConnectedAccount[]>(listConnectedAccounts);
  const google = data?.find((account) => account.provider.id === "google");
  const disconnecting = useSubmit(async () => {
    if (google) setData(await disconnectAccount(google));
  });
  const connectError = params.has("error") ? "That Google account could not be connected." : null;

  return (
    <Section
      title="Sign-in methods"
      loading={!data}
      error={error ?? disconnecting.error?.message ?? connectError}
    >
      <ul className="grid gap-4">
        <li>
          <p className="font-medium">Password</p>
          <p className="text-sm text-muted">
            {user.has_usable_password
              ? "Every password sign-in also needs a code sent to your email address."
              : "Not set. You sign in with Google."}
          </p>
        </li>
        <li className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Google</p>
            <p className="text-sm text-muted">
              {google
                ? google.display
                : availability === "unavailable"
                  ? "Google sign-in is not set up on this server."
                  : "Not connected."}
            </p>
          </div>
          {google ? (
            <Button
              variant="secondary"
              busy={disconnecting.busy}
              onClick={() => void disconnecting.run()}
            >
              Disconnect
            </Button>
          ) : (
            <Button
              variant="secondary"
              disabled={availability !== "available"}
              onClick={() => continueWithGoogle("connect")}
            >
              Connect
            </Button>
          )}
        </li>
      </ul>
    </Section>
  );
}

function SessionRow({
  session,
  onEnded,
}: {
  session: ActiveSession;
  onEnded: (sessions: ActiveSession[]) => void;
}) {
  const ending = useSubmit(async () => onEnded(await endSession(session.id)));
  const browser = describeBrowser(session.user_agent);
  return (
    <li className="flex items-center justify-between gap-4">
      <div>
        <p className="font-medium">{browser}</p>
        <p className="text-sm text-muted">
          {session.ip}, signed in {dateTime.format(session.created_at * 1000)}
        </p>
        {ending.error && <p className="text-sm text-danger">{ending.error.message}</p>}
      </div>
      {session.is_current ? (
        <span className="text-sm whitespace-nowrap text-muted">This browser</span>
      ) : (
        <Button
          variant="secondary"
          busy={ending.busy}
          aria-label={`Sign out ${browser}`}
          onClick={() => void ending.run()}
        >
          Sign out
        </Button>
      )}
    </li>
  );
}

function ActiveSessions() {
  const { data, setData, error } = useLoaded<ActiveSession[]>(listSessions);
  return (
    <Section title="Where you are signed in" loading={!data} error={error}>
      <ul className="grid gap-4">
        {data?.map((session) => (
          <SessionRow key={session.id} session={session} onEnded={setData} />
        ))}
      </ul>
    </Section>
  );
}

function RecentActivity() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => listSecurityEvents(page), [page]);
  const { data, error } = useLoaded<Page<SecurityEvent>>(load);
  return (
    <Section title="Recent activity" loading={!data} error={error}>
      <ul className="grid gap-3">
        {data?.results.map((event) => (
          <li key={event.id} className="grid gap-x-4 sm:grid-cols-[1fr_auto]">
            <span>{event.description}</span>
            <time dateTime={event.created_at} className="text-sm text-muted tabular-nums">
              {dateTime.format(new Date(event.created_at))}
            </time>
            <span className="text-sm text-muted">
              {describeBrowser(event.user_agent)}
              {event.ip_address && `, ${event.ip_address}`}
            </span>
          </li>
        ))}
      </ul>
      {data && (data.next || data.previous) && (
        <div className="flex gap-3">
          <Button
            variant="secondary"
            disabled={!data.previous}
            onClick={() => setPage(page - 1)}
          >
            Newer
          </Button>
          <Button variant="secondary" disabled={!data.next} onClick={() => setPage(page + 1)}>
            Older
          </Button>
        </div>
      )}
    </Section>
  );
}

export function Account({ user }: { user: User }) {
  const { update } = useSession();
  const signingOut = useSubmit(async () => update(await signOut()));

  useEffect(() => {
    document.title = "Account · Self Study";
  }, []);

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-3">
          <p className="flex items-center gap-2 font-semibold">
            <img src="/favicon.svg" alt="" className="size-6" />
            Self Study
          </p>
          <Button variant="secondary" busy={signingOut.busy} onClick={() => void signingOut.run()}>
            Sign out
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-10">
        {signingOut.error && <Notice tone="error">{signingOut.error.message}</Notice>}
        <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
        <p className="mt-1 mb-8 text-muted">
          {user.display === user.email ? user.email : `${user.display}, ${user.email}`}
        </p>
        <SignInMethods user={user} />
        <ActiveSessions />
        <RecentActivity />
      </main>
    </>
  );
}
