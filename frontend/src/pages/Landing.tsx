import { useEffect } from "react";
import { Link } from "react-router";

import { ButtonLink } from "../components/ButtonLink";
import { Logo } from "../components/Logo";

const STEPS = [
  {
    title: "Say what you want to be able to do",
    detail:
      "Give the goal in your own words, with your level, the time you have each day and the language you study in.",
  },
  {
    title: "Get an ordered path",
    detail:
      "Modules that build on each other, with lessons, practice and honest time estimates. The path is a draft until you accept it.",
  },
  {
    title: "Make it yours",
    detail:
      "Rename, reorder, add or remove anything, or ask for a new version. The dates follow from your daily time.",
  },
];

export function Landing() {
  useEffect(() => {
    document.title = "Self Study";
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-6">
      <header className="flex items-center justify-between py-4">
        <Logo />
        <Link to="/sign-in" className="text-accent underline underline-offset-4">
          Sign in
        </Link>
      </header>
      <main className="py-16 sm:py-24">
        <h1 className="max-w-2xl text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
          Know what to study next, and why it comes next.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Self Study turns a learning goal into a path you can follow alone: what to learn, in which
          order, and how long it will take at your pace.
        </p>
        <ButtonLink to="/sign-up" className="mt-8">
          Create an account
        </ButtonLink>
        <ol className="mt-20 grid gap-8 border-t border-line pt-8 sm:grid-cols-3">
          {STEPS.map(({ title, detail }) => (
            <li key={title}>
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-muted">{detail}</p>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
