import { type ReactNode, useEffect } from "react";

interface Props {
  title: string;
  intro?: ReactNode;
  /** Buttons for the page as a whole. */
  actions?: ReactNode;
  children: ReactNode;
}

export function Page({ title, intro, actions, children }: Props) {
  useEffect(() => {
    document.title = `${title} · Self Study`;
  }, [title]);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-10 sm:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 sm:mb-10">
        <div className="grid max-w-2xl gap-3">
          <h1 className="text-4xl leading-tight sm:text-5xl">{title}</h1>
          {intro && <div className="grid gap-2 text-lg text-muted">{intro}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
