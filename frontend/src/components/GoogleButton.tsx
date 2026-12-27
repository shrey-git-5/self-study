import { useEffect, useState } from "react";

import { continueWithGoogle, isGoogleAvailable } from "../api/auth";
import { Button } from "./Button";

type Availability = "checking" | "available" | "unavailable";

export function useGoogleAvailability(): Availability {
  const [state, setState] = useState<Availability>("checking");
  useEffect(() => {
    let current = true;
    isGoogleAvailable()
      .catch(() => false)
      .then((available) => current && setState(available ? "available" : "unavailable"));
    return () => {
      current = false;
    };
  }, []);
  return state;
}

export function GoogleButton() {
  const availability = useGoogleAvailability();
  return (
    <div className="grid gap-2">
      <Button
        variant="secondary"
        disabled={availability !== "available"}
        onClick={() => continueWithGoogle("login")}
      >
        Continue with Google
      </Button>
      {availability === "unavailable" && (
        <p className="text-sm text-muted">Google sign-in is not set up on this server.</p>
      )}
    </div>
  );
}
