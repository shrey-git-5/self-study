import { useState } from "react";

import { confirmAdult } from "../api/account";
import { signOut } from "../api/auth";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { AdultCheckbox } from "../components/AdultCheckbox";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/Button";
import { Notice } from "../components/Notice";

/** Asked once of people who arrive through Google, or whose account is older than the question. */
export function ConfirmAge() {
  const { refresh, update } = useSession();
  const [adult, setAdult] = useState(false);
  const confirming = useSubmit(async () => {
    await confirmAdult();
    await refresh();
  });
  const leaving = useSubmit(async () => update(await signOut()));
  const error = confirming.error ?? leaving.error;

  return (
    <AuthLayout title="Are you 18 or older?" intro="Self Study is made for college and beyond.">
      {error && <Notice tone="error">{error.message}</Notice>}
      <form onSubmit={confirming.onSubmit} className="grid gap-5">
        <AdultCheckbox checked={adult} onChange={setAdult} />
        <Button type="submit" busy={confirming.busy}>
          Continue
        </Button>
      </form>
      <p>
        If you are younger, you can join when you turn 18. Nothing about your studies is saved, and
        nothing is sent to an AI service, until you confirm.
      </p>
      <div>
        <Button variant="text" busy={leaving.busy} onClick={() => void leaving.run()}>
          Sign out
        </Button>
      </div>
    </AuthLayout>
  );
}
