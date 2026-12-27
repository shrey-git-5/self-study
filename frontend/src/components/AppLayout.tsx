import { Link, NavLink, Outlet } from "react-router";

import { signOut } from "../api/auth";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Logo } from "./Logo";
import { Notice } from "./Notice";

const LINKS: { to: string; label: string; icon: IconName }[] = [
  { to: "/learning", label: "My learning", icon: "layers" },
  { to: "/goals/new", label: "New path", icon: "plus" },
  { to: "/account", label: "Settings", icon: "gear" },
];

/** The frame around every signed-in page. */
export function AppLayout() {
  const { update } = useSession();
  const signingOut = useSubmit(async () => update(await signOut()));

  return (
    <div className="lg:grid lg:grid-cols-[17rem_1fr]">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:m-2 focus:bg-card focus:p-2"
      >
        Skip to content
      </a>
      <header className="flex flex-wrap items-center justify-between gap-x-4 border-line bg-card px-4 pt-3 max-lg:border-b lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:border-r lg:px-4 lg:py-7">
        <Link to="/learning" aria-label="Self Study" className="py-2 lg:mb-8 lg:px-3">
          <Logo />
        </Link>
        <nav
          aria-label="Main"
          className="order-last flex w-full gap-1 overflow-x-auto py-2 lg:order-none lg:flex-col lg:py-0"
        >
          {LINKS.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              className="flex min-h-11 items-center gap-3 rounded-control px-3 font-medium whitespace-nowrap hover:bg-paper aria-[current=page]:bg-sage lg:min-h-12"
            >
              <Icon name={icon} className="size-5.5 max-sm:hidden" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="lg:mt-auto lg:px-3">
          <Button variant="text" busy={signingOut.busy} onClick={() => void signingOut.run()}>
            Sign out
          </Button>
        </div>
      </header>
      <main id="content" className="min-w-0">
        {signingOut.error && <Notice tone="error">{signingOut.error.message}</Notice>}
        <Outlet />
      </main>
    </div>
  );
}
