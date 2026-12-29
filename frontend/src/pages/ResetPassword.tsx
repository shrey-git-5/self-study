import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { getSession, resetPassword } from "../api/auth";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { Notice } from "../components/Notice";

export function ResetPassword() {
  const navigate = useNavigate();
  const { update } = useSession();
  // The key travels in the URL fragment, which browsers do not send to servers.
  const [key] = useState(() => window.location.hash.slice(1));
  const [password, setPassword] = useState("");
  const { busy, error, onSubmit } = useSubmit(async () => {
    await resetPassword(key, password);
    // Resetting ends every session, possibly including one in this browser.
    update(await getSession(), "Your password has been changed. Sign in with the new one.");
    void navigate("/sign-in", { replace: true });
  });

  useEffect(() => {
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  if (!key || error?.forField("key")) {
    return (
      <AuthLayout
        title="This link no longer works"
        intro="Reset links work once and expire after an hour."
      >
        <p className="text-base">
          <Link to="/forgot-password" viewTransition className="text-accent underline underline-offset-4">
            Request a new link
          </Link>
        </p>
      </AuthLayout>
    );
  }
  const passwordError = error?.forField("password");
  return (
    <AuthLayout
      title="Choose a new password"
      intro="This signs you out everywhere you are currently signed in."
    >
      {error && !passwordError && <Notice tone="error">{error.message}</Notice>}
      <form onSubmit={onSubmit} className="grid gap-5">
        <Field
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          hint="At least 12 characters."
          value={password}
          error={passwordError}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" busy={busy}>
          Change password
        </Button>
      </form>
    </AuthLayout>
  );
}
