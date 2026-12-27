import { useSearchParams } from "react-router";

import { useSession } from "../auth/session";
import { SignIn } from "./SignIn";

/** Where Google sign-in returns to when it did not already lead to a session or a code step. */
export function GoogleCallback() {
  const [params] = useSearchParams();
  const { pending } = useSession();

  let notice = "Google sign-in did not complete. Try again.";
  if (params.get("error") === "cancelled") {
    notice = "Google sign-in was cancelled.";
  } else if (pending === "provider_signup") {
    notice =
      "An account with this email address already exists. Sign in with your password, then connect Google from your account page.";
  }
  return <SignIn notice={notice} />;
}
