import { type ReactNode, useEffect } from "react";

interface Props {
  title: string;
  intro?: ReactNode;
  /** Buttons for the page as a whole. */
  actions?: ReactNode;
  /** Stands on the lower edge of the heading. */
  picture?: ReactNode;
  children: ReactNode;
}

export function Page({ title, intro, actions, picture, children }: Props) {
  useEffect(() => {
    document.title = `${title} · Self Study`;
  }, [title]);

  const buttons = <div className="flex flex-wrap gap-3">{actions}</div>;
  return (
    <>
      <div className="border-b-8 border-accent bg-wall">
        <div className="gutter grid items-end gap-x-12 md:grid-cols-[1fr_auto]">
          <div className="grid max-w-2xl gap-4 pt-10 pb-10 sm:pt-14">
            <h1 className="text-4xl leading-none sm:text-5xl">{title}</h1>
            {intro && <div className="grid gap-3 text-lg leading-snug">{intro}</div>}
            {actions && picture && buttons}
          </div>
          {!picture && actions && <div className="pb-10 max-md:-mt-4">{buttons}</div>}
          {picture && <div className="w-full pt-2 md:w-80 md:pt-10 lg:w-96">{picture}</div>}
        </div>
      </div>
      <div className="gutter py-10 sm:py-14">{children}</div>
    </>
  );
}
