import { Link, NavLink, Outlet, useLocation } from "react-router";

import { signOut } from "../api/auth";
import plant from "../art/plant.webp";
import { useSession } from "../auth/session";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Logo } from "./Logo";
import { Notice } from "./Notice";

const LINKS: { to: string; label: string; icon: IconName; also?: RegExp }[] = [
  { to: "/learning", label: "My learning", icon: "home", also: /^\/(paths|goals|lessons)\// },
  { to: "/explore", label: "Explore", icon: "compass" },
  { to: "/notes", label: "Notes", icon: "page" },
  { to: "/tests", label: "Tests", icon: "test" },
  { to: "/account", label: "Settings", icon: "gear" },
];

/** The frame around every signed-in page. */
export function AppLayout() {
  const { update } = useSession();
  const { pathname } = useLocation();
  const signingOut = useSubmit(async () => update(await signOut()));

  return (
    <div className="lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:m-2 focus:bg-card focus:p-2"
      >
        Skip to content
      </a>
      <header className="flex flex-wrap items-center justify-between gap-x-4 border-line bg-paper px-4 pt-3 max-lg:border-b lg:sticky lg:top-0 lg:isolate lg:h-dvh lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:border-r lg:px-4 lg:py-7">
        <Link to="/learning" aria-label="Self Study" className="py-2 lg:mb-4 lg:border-b lg:border-line lg:px-3 lg:pb-8">
          <Logo />
        </Link>
        <nav
          aria-label="Main"
          className="order-last flex w-full gap-1 overflow-x-auto py-2 lg:order-none lg:flex-col lg:gap-2 lg:py-2"
        >
          {LINKS.map(({ to, label, icon, also }) => (
            <NavLink
              key={to}
              to={to}
              data-within={also?.test(pathname) || undefined}
              className="flex min-h-11 items-center gap-4 rounded-control px-3.5 text-lg whitespace-nowrap hover:bg-card data-within:bg-sage data-within:font-semibold aria-[current=page]:bg-sage aria-[current=page]:font-semibold lg:min-h-13"
            >
              <Icon name={icon} className="size-6 max-lg:hidden" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="lg:px-3.5 lg:pt-3">
          <Button variant="text" busy={signingOut.busy} onClick={() => void signingOut.run()}>
            Sign out
          </Button>
        </div>
        <img
          src={plant}
          alt=""
          className="absolute bottom-0 left-0 -z-10 w-full mix-blend-multiply max-lg:hidden [@media(max-height:680px)]:hidden"
        />
      </header>
      <main id="content" className="min-w-0">
        {signingOut.error && <Notice tone="error">{signingOut.error.message}</Notice>}
        <Outlet />
      </main>
    </div>
  );
}
