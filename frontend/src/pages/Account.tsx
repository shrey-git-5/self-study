import { type ReactNode, useCallback, useState } from "react";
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
  type User,
} from "../api/auth";
import { getProfile, getUsage, type Profile, updateProfile, type Usage } from "../api/account";
import { getProfile as getLearner, type LearnerProfile, updateProfile as updateLearner } from "../api/learning";
import { useSession } from "../auth/session";
import { useLoaded } from "../auth/useLoaded";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { useGoogleAvailability } from "../components/GoogleButton";
import { Notice } from "../components/Notice";
import { Page as PageLayout } from "../components/Page";
import { StageQuestion } from "../questions/StageQuestion";
import { describeBrowser } from "./describeBrowser";

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

interface SectionProps {
  title: string;
  error: string | null;
  loading: boolean;
  children: ReactNode;
}

function Section({ title, error, loading, children }: SectionProps) {
  return (
    <section className="grid gap-4 border-t border-line py-10 first:border-t-0 first:pt-0 md:grid-cols-[17rem_1fr]">
      <h2 className="text-2xl leading-tight">{title}</h2>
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
          <p className="text-base text-muted">
            {user.has_usable_password
              ? "Every password sign-in also needs a code sent to your email address."
              : "Not set. You sign in with Google."}
          </p>
        </li>
        <li className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Google</p>
            <p className="text-base text-muted">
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
        <p className="text-base text-muted">
          {session.ip}, signed in {dateTime.format(session.created_at * 1000)}
        </p>
        {ending.error && <p className="text-base text-danger">{ending.error.message}</p>}
      </div>
      {session.is_current ? (
        <span className="text-base whitespace-nowrap text-muted">This browser</span>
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
            <time dateTime={event.created_at} className="text-base text-muted tabular-nums">
              {dateTime.format(new Date(event.created_at))}
            </time>
            <span className="text-base text-muted">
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

function ProfileForm({ profile }: { profile: Profile }) {
  const { refresh } = useSession();
  const [name, setName] = useState(profile.name);
  const [saved, setSaved] = useState(false);
  const saving = useSubmit(async () => {
    setSaved(false);
    await updateProfile({ name });
    await refresh();
    setSaved(true);
  });
  const nameError = saving.error?.forField("name");
  return (
    <form onSubmit={saving.onSubmit} className="grid max-w-sm gap-4">
      {saving.error && !nameError && <Notice tone="error">{saving.error.message}</Notice>}
      {saved && <Notice tone="info">Saved.</Notice>}
      <Field
        label="Name"
        type="text"
        autoComplete="name"
        required
        maxLength={150}
        value={name}
        error={nameError}
        onChange={(event) => setName(event.target.value)}
      />
      <div>
        <Button type="submit" variant="secondary" busy={saving.busy}>
          Save
        </Button>
      </div>
    </form>
  );
}

function ProfileSection() {
  const { data, error } = useLoaded<Profile>(getProfile);
  return (
    <Section title="Profile" loading={!data} error={error}>
      {data && <ProfileForm profile={data} />}
    </Section>
  );
}

function LearnerForm({ learner }: { learner: LearnerProfile }) {
  const [answer, setAnswer] = useState({ stage: learner.stage, background: learner.background });
  const [saved, setSaved] = useState(false);
  const saving = useSubmit(async () => {
    setSaved(false);
    await updateLearner(answer);
    setSaved(true);
  });
  const fieldError = saving.error?.forField("background");
  return (
    <form onSubmit={saving.onSubmit} className="grid gap-5">
      {saving.error && !fieldError && <Notice tone="error">{saving.error.message}</Notice>}
      {saved && <Notice tone="info">Saved. New paths will use this.</Notice>}
      <StageQuestion
        {...answer}
        error={fieldError}
        onChange={(next) => {
          setAnswer(next);
          setSaved(false);
        }}
      />
      <div>
        <Button type="submit" variant="secondary" busy={saving.busy}>
          Save
        </Button>
      </div>
    </form>
  );
}

function LearnerSection() {
  const { data, error } = useLoaded<LearnerProfile>(getLearner);
  return (
    <Section title="You as a learner" loading={!data} error={error}>
      {data && <LearnerForm learner={data} />}
    </Section>
  );
}

function UsageSection() {
  const { data, error } = useLoaded<Usage>(getUsage);
  return (
    <Section title="AI generation" loading={!data} error={error}>
      {data && (
        <p>
          {data.configured
            ? `${data.used_today} of ${data.daily_limit} used today. The count resets at ${resetTime()}.`
            : "Not set up on this server. It needs a Gemini API key."}
        </p>
      )}
    </Section>
  );
}

/** Midnight UTC, in the learner's own time. */
function resetTime(): string {
  const midnight = new Date();
  midnight.setUTCHours(24, 0, 0, 0);
  return midnight.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function Account({ user }: { user: User }) {
  return (
    <PageLayout title="Settings" intro={user.email}>
      <ProfileSection />
      <LearnerSection />
      <SignInMethods user={user} />
      <ActiveSessions />
      <UsageSection />
      <RecentActivity />
    </PageLayout>
  );
}
