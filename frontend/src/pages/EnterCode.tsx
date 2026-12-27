import { useEffect, useState } from "react";

import {
  confirmSignInCode,
  getSession,
  resendSignInCode,
  resendVerification,
  signOut,
  verifyEmail,
} from "../api/auth";
import { ApiError } from "../api/client";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { Notice } from "../components/Notice";

/** Matches the server, which enforces it. */
const RESEND_COOLDOWN_SECONDS = 60;

const STEPS = {
  login_by_code: {
    title: "Enter your sign-in code",
    intro: "We sent a six-digit code to your email address. It expires in 5 minutes.",
    confirm: confirmSignInCode,
    resend: resendSignInCode,
  },
  verify_email: {
    title: "Confirm your email address",
    intro: "We sent a six-digit code to the address you entered. It expires in 5 minutes.",
    confirm: verifyEmail,
    resend: resendVerification,
  },
};

function useCountdown(seconds: number) {
  const [endsAt, setEndsAt] = useState(() => Date.now() + seconds * 1000);
  const [now, setNow] = useState(() => Date.now());
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const running = remaining > 0;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  function restart() {
    setNow(Date.now());
    setEndsAt(Date.now() + seconds * 1000);
  }
  return { remaining, restart };
}

export function EnterCode({ step }: { step: keyof typeof STEPS }) {
  const { title, intro, confirm, resend } = STEPS[step];
  const { update } = useSession();
  const [code, setCode] = useState("");
  const [resent, setResent] = useState(false);
  const cooldown = useCountdown(RESEND_COOLDOWN_SECONDS);

  /** 409 means the code expired or its attempts are used up; the server has dropped it. */
  async function restartIfEnded(error: unknown): Promise<void> {
    if (!(error instanceof ApiError) || error.status !== 409) throw error;
    const session = await getSession();
    if (session.pending) throw new ApiError(400, [{ message: "No more codes can be sent." }]);
    update(session, "That code is no longer valid. Sign in with your password to get another.");
  }

  const submission = useSubmit(async () => {
    setResent(false);
    try {
      update(await confirm(code));
    } catch (error) {
      await restartIfEnded(error);
    }
  });
  const resending = useSubmit(async () => {
    setResent(false);
    try {
      await resend();
      setCode("");
      setResent(true);
      cooldown.restart();
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        throw new ApiError(429, [{ message: "Too many codes requested. Wait before asking for another." }]);
      }
      await restartIfEnded(error);
    }
  });
  const cancelling = useSubmit(async () => update(await signOut()));
  const codeError = submission.error?.forField("code") ?? submission.error?.forField("key");
  const otherError = resending.error ?? cancelling.error ?? (codeError ? null : submission.error);

  return (
    <AuthLayout title={title} intro={intro}>
      {resent && <Notice tone="info">A new code is on its way. The previous one no longer works.</Notice>}
      {otherError && <Notice tone="error">{otherError.message}</Notice>}
      <form onSubmit={submission.onSubmit} className="grid gap-5">
        <Field
          label="Six-digit code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          title="Six digits"
          required
          // The code is the only thing to do on this page.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          value={code}
          error={codeError}
          className="text-xl tracking-[0.3em] tabular-nums"
          // Tolerates codes pasted with spaces.
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
        />
        <Button type="submit" busy={submission.busy}>
          Continue
        </Button>
      </form>
      <div className="flex justify-between text-base">
        <Button
          variant="text"
          busy={resending.busy}
          disabled={cooldown.remaining > 0}
          onClick={() => void resending.run()}
        >
          {cooldown.remaining > 0 ? `Send a new code in ${cooldown.remaining}s` : "Send a new code"}
        </Button>
        <Button variant="text" busy={cancelling.busy} onClick={() => void cancelling.run()}>
          Start over
        </Button>
      </div>
    </AuthLayout>
  );
}
