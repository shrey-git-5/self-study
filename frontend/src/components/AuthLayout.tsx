import { type ReactNode, useEffect } from "react";
import { Link } from "react-router";

import { EXAMPLES } from "../landing/examples";
import { summarise } from "../learning/order";
import { BookStack } from "./BookStack";
import { Desk } from "./Desk";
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
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 pt-6 pb-16 sm:px-10">
        <p>
          <Link to="/" className="inline-block py-2">
            <Logo />
          </Link>
        </p>
        <main className="m-auto grid w-full max-w-sm gap-6 pt-10">
          <div className="grid gap-2">
            <h1 className="text-4xl leading-none">{title}</h1>
            {intro && <p className="text-muted">{intro}</p>}
          </div>
          {children}
        </main>
      </div>
      <div
        className="hidden flex-col justify-end border-b-[5rem] border-accent bg-wall px-10 pt-16 lg:flex"
        aria-hidden="true"
      >
        <Desk>
          <BookStack modules={summarise(EXAMPLES[0].modules)} height={250} />
        </Desk>
      </div>
    </div>
  );
}
