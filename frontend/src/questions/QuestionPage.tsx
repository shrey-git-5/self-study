import { type FormEvent, type ReactNode, useEffect, useRef } from "react";
import { Link } from "react-router";

import { Button } from "../components/Button";
import { Courtyard } from "../components/Courtyard";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";

interface Props {
  title: string;
  intro?: string;
  number: number;
  total: number;
  /** Leaves the questions: Skip for now, or Cancel. */
  exit: ReactNode;
  submitLabel: string;
  busy: boolean;
  onBack?: () => void;
  onSubmit: (event: FormEvent) => void;
  children: ReactNode;
}

/** One question to a page, beside the courtyard. */
export function QuestionPage({
  title,
  intro,
  number,
  total,
  exit,
  submitLabel,
  busy,
  onBack,
  onSubmit,
  children,
}: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${title} · Self Study`;
    // The page changes without a load, so say so to screen readers and start from the top.
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [title]);
  const last = number === total;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(20rem,32%)_1fr]">
      <div className="relative max-lg:hidden">
        <Courtyard shared focus={0.86} className="sticky top-0 h-dvh" />
      </div>
      <form onSubmit={onSubmit} className="flex min-w-0 flex-col px-5 pt-5 pb-8 sm:px-12 lg:pt-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link to="/learning" aria-label="Self Study" className="py-2">
            <Logo />
          </Link>
          <div className="order-last flex w-full items-center gap-4 sm:order-none sm:ml-auto sm:w-72">
            <span className="whitespace-nowrap">
              Step {number} of {total}
            </span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
              <span
                className="block h-full rounded-full bg-accent transition-[width] duration-500"
                style={{ width: `${(number / total) * 100}%` }}
              />
            </span>
          </div>
          <div className="ml-auto sm:ml-0">{exit}</div>
        </div>
        <main className="w-full max-w-4xl pt-10 lg:pt-16">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-4xl leading-tight outline-none sm:text-5xl"
          >
            {title}
          </h1>
          {intro && <p className="mt-2 text-lg text-muted">{intro}</p>}
          <div className="mt-8 grid gap-7">{children}</div>
          <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-line pt-6">
            {onBack && (
              <Button variant="secondary" onClick={onBack}>
                <Icon name="back" className="size-5" />
                Back
              </Button>
            )}
            <Button type="submit" busy={busy} className="ml-auto">
              {submitLabel}
              {!last && <Icon name="arrow" className="size-5" />}
            </Button>
          </div>
        </main>
      </form>
    </div>
  );
}
