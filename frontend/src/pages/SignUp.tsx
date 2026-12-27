import { useState } from "react";
import { Link } from "react-router";

import { signUp } from "../api/auth";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { AdultCheckbox } from "../components/AdultCheckbox";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { GoogleButton } from "../components/GoogleButton";
import { Notice } from "../components/Notice";

export function SignUp() {
  const { update } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adult, setAdult] = useState(false);
  const { busy, error, onSubmit } = useSubmit(async () =>
    update(await signUp(name, email, password, adult)),
  );
  const nameError = error?.forField("name");
  const emailError = error?.forField("email");
  const passwordError = error?.forField("password");
  const adultError = error?.forField("is_adult");
  const isFieldError = nameError ?? emailError ?? passwordError ?? adultError;

  return (
    <AuthLayout title="Create an account">
      {error && !isFieldError && <Notice tone="error">{error.message}</Notice>}
      <form onSubmit={onSubmit} className="grid gap-5">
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
        <Field
          label="Email address"
          type="email"
          autoComplete="username"
          required
          value={email}
          error={emailError}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          hint="At least 12 characters."
          value={password}
          error={passwordError}
          onChange={(event) => setPassword(event.target.value)}
        />
        <AdultCheckbox checked={adult} error={adultError} onChange={setAdult} />
        <Button type="submit" busy={busy}>
          Create account
        </Button>
      </form>
      <GoogleButton />
      <p className="text-base">
        Already registered?{" "}
        <Link to="/sign-in" viewTransition className="text-accent underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
