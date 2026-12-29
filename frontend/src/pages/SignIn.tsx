import { useState } from "react";
import { Link } from "react-router";

import { signIn } from "../api/auth";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { GoogleButton } from "../components/GoogleButton";
import { Notice } from "../components/Notice";

export function SignIn({ notice }: { notice?: string }) {
  const { update, notice: sessionNotice } = useSession();
  const shownNotice = notice ?? sessionNotice;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, onSubmit } = useSubmit(async () => update(await signIn(email, password)));

  return (
    <AuthLayout title="Sign in">
      {shownNotice && !error && <Notice tone="info">{shownNotice}</Notice>}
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
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" busy={busy}>
          Sign in
        </Button>
      </form>
      <GoogleButton />
      <p className="flex justify-between text-base">
        <Link to="/sign-up" viewTransition className="text-accent underline underline-offset-4">
          Create an account
        </Link>
        <Link to="/forgot-password" viewTransition className="text-accent underline underline-offset-4">
          Forgot password
        </Link>
      </p>
    </AuthLayout>
  );
}
