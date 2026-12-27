import { type ReactNode, useEffect } from "react";
import { Link } from "react-router";

import { Logo } from "./Logo";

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
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col px-6 pt-10 pb-16 sm:pt-[14vh]">
      <p className="mb-10">
        <Link to="/" className="inline-block">
          <Logo />
        </Link>
      </p>
      <main className="grid gap-6">
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {intro && <p className="text-muted">{intro}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
