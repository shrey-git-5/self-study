import { useState } from "react";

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

const STEPS = {
  login_by_code: {
    title: "Enter your sign-in code",
    intro: "We sent a six-digit code to your email address. It expires in 10 minutes.",
    confirm: confirmSignInCode,
    resend: resendSignInCode,
  },
  verify_email: {
    title: "Confirm your email address",
    intro: "We sent a six-digit code to the address you entered. It expires in 15 minutes.",
    confirm: verifyEmail,
    resend: resendVerification,
  },
};

export function EnterCode({ step }: { step: keyof typeof STEPS }) {
  const { title, intro, confirm, resend } = STEPS[step];
  const { update } = useSession();
  const [code, setCode] = useState("");
  const [resent, setResent] = useState(false);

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
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        throw new ApiError(429, [{ message: "Wait a few seconds before asking for another code." }]);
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
      <div className="flex justify-between text-sm">
        <Button variant="text" busy={resending.busy} onClick={() => void resending.run()}>
          Send a new code
        </Button>
        <Button variant="text" busy={cancelling.busy} onClick={() => void cancelling.run()}>
          Start over
        </Button>
      </div>
    </AuthLayout>
  );
}
