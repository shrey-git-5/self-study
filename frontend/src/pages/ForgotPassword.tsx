import { useState } from "react";
import { Link } from "react-router";

import { requestPasswordReset } from "../api/auth";
import { useSubmit } from "../auth/useSubmit";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { Notice } from "../components/Notice";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, error, onSubmit } = useSubmit(async () => {
    await requestPasswordReset(email);
    setSent(true);
  });
  const backToSignIn = (
    <p className="text-base">
      <Link to="/sign-in" viewTransition className="text-accent underline underline-offset-4">
        Back to sign in
      </Link>
    </p>
  );

  if (sent) {
    return (
      <AuthLayout
        title="Check your email"
        intro={`If ${email} has an account, a link to choose a new password is on its way. It works for one hour.`}
      >
        {backToSignIn}
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Reset your password" intro="We will email you a link to choose a new one.">
      {error && <Notice tone="error">{error.message}</Notice>}
      <form onSubmit={onSubmit} className="grid gap-5">
        <Field
          label="Email address"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button type="submit" busy={busy}>
          Email me a link
        </Button>
      </form>
      {backToSignIn}
    </AuthLayout>
  );
}
