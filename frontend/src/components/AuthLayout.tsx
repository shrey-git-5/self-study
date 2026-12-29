import { type ReactNode, useEffect } from "react";
import { Link } from "react-router";

import { Courtyard } from "./Courtyard";
import { Logo } from "./Logo";

/** The courtyard beside a form. Without children it holds the place while the page loads. */
export function AuthFrame({ children }: { children?: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.25fr]">
      <Courtyard shared focus={0.88} className="relative h-36 sm:h-48 lg:h-auto" />
      <div className="flex flex-col px-6 pt-5 pb-16 sm:px-12 lg:pt-8">
        <p>
          <Link to="/" viewTransition className="inline-block py-2">
            <Logo />
          </Link>
        </p>
        <main className="mx-auto grid w-full max-w-md gap-6 pt-10 lg:my-auto">{children}</main>
      </div>
    </div>
  );
}

interface Props {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}

export function AuthLayout({ title, intro, children }: Props) {
  useEffect(() => {
    document.title = `${title} · Self Study`;
  }, [title]);

  return (
    <AuthFrame>
      <div className="grid gap-2">
        <h1 className="text-4xl leading-tight sm:text-5xl">{title}</h1>
        {intro && <p className="text-lg text-muted">{intro}</p>}
      </div>
      {children}
    </AuthFrame>
  );
}
