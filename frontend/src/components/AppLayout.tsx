import { Link, NavLink, Outlet } from "react-router";

import { signOut } from "../api/auth";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "./Button";
import { Logo } from "./Logo";
import { Notice } from "./Notice";

const LINKS = [
  { to: "/learning", label: "Learning" },
  { to: "/account", label: "Account" },
];

/** The frame around every signed-in page. */
export function AppLayout() {
  const { update } = useSession();
  const signingOut = useSubmit(async () => update(await signOut()));

  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:bg-white focus:p-2"
      >
        Skip to content
      </a>
      <header>
        <div className="gutter flex flex-wrap items-center gap-x-8">
          <Link to="/learning" aria-label="Self Study" className="py-3">
            <Logo />
          </Link>
          <nav aria-label="Main" className="order-last flex gap-6 sm:order-none">
            {LINKS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className="border-y-4 border-transparent py-3.5 font-medium text-muted hover:text-ink aria-[current=page]:border-b-accent aria-[current=page]:text-ink"
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto">
            <Button variant="text" busy={signingOut.busy} onClick={() => void signingOut.run()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      {signingOut.error && <Notice tone="error">{signingOut.error.message}</Notice>}
      <main id="content">
        <Outlet />
      </main>
    </>
  );
}
