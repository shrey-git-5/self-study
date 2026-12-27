import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router";

import { LANGUAGES } from "../api/learning";
import { BookStack } from "../components/BookStack";
import { ButtonLink } from "../components/ButtonLink";
import { Desk } from "../components/Desk";
import { Logo } from "../components/Logo";
import { ModuleDetails } from "../learning/ModuleDetails";
import { summarise } from "../learning/order";
import { EXAMPLES } from "./examples";
import { OrderDemo } from "./OrderDemo";
import { PaceDemo } from "./PaceDemo";

const SECTIONS = [
  { id: "plan", label: "Your plan" },
  { id: "order", label: "Your changes" },
  { id: "next", label: "What is coming" },
  { id: "questions", label: "Questions" },
];

const NEXT = [
  {
    title: "Videos for each module",
    detail: "Real YouTube lessons, found for your level and played in YouTube's own player.",
  },
  {
    title: "A place to study",
    detail: "Lessons you can mark as done, and progress counted only from what you finish.",
  },
  {
    title: "Notes, quizzes and flashcards",
    detail: "Made when you ask for them, from the lesson you are on.",
  },
];

const QUESTIONS = [
  {
    question: "What do I need to start?",
    answer:
      "An email address and a goal. You also choose your level now, the minutes you have each day, a language and whether you prefer practice or theory.",
  },
  {
    question: "Who writes the path?",
    answer:
      "Google's Gemini drafts it from your answers. It can be wrong, so every path starts as a draft. You read it, change it and decide whether to use it.",
  },
  {
    question: "What is sent to the AI service?",
    answer:
      "Your goal and the choices you made with it. Your name and email address are not sent.",
  },
  {
    question: "Can I study in my own language?",
    answer: `You can ask for a path in any of these: ${Object.values(LANGUAGES).join(", ")}.`,
  },
  {
    question: "What if a goal turns out too big?",
    answer:
      "If the path runs past the date you set, you are told, with the daily minutes it would take to finish in time. You can then remove lessons or ask for a shorter version.",
  },
];

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-4">
      <h2 className="text-4xl leading-none sm:text-5xl">{title}</h2>
      <p className="max-w-lg text-lg leading-snug">{children}</p>
    </div>
  );
}

export function Landing() {
  const [example, setExample] = useState(EXAMPLES[0]);
  const firstModule = example.modules[0];

  useEffect(() => {
    document.title = "Self Study: learn in the right order";
  }, []);

  return (
    <>
      <div className="border-b-[1.75rem] border-accent bg-wall">
        <header className="gutter flex flex-wrap items-center gap-x-8 gap-y-1 py-5">
          <Logo />
          <nav aria-label="Main" className="mr-auto hidden gap-7 md:flex">
            {SECTIONS.map(({ id, label }) => (
              <a key={id} href={`#${id}`} className="py-2 font-medium hover:underline">
                {label}
              </a>
            ))}
          </nav>
          <Link to="/sign-in" className="ml-auto py-2.5 font-medium hover:underline md:ml-0">
            Sign in
          </Link>
          <ButtonLink to="/sign-up" className="max-sm:hidden">
            Create an account
          </ButtonLink>
        </header>

        <div className="gutter grid items-end gap-x-10 lg:grid-cols-[1fr_1.15fr]">
          <div className="grid gap-6 pt-10 pb-10 lg:self-center lg:pt-6 lg:pb-16">
            <h1 className="text-6xl leading-[0.92] sm:text-7xl xl:text-[5.5rem]">
              Learn anything, in the right order.
            </h1>
            <p className="max-w-md text-xl leading-snug">
              Say what you want to be able to do and how long you have each day. Self Study plans
              the modules, the lessons and the date you will finish.
            </p>
            <div>
              <ButtonLink to="/sign-up" className="min-h-13 px-6 text-lg">
                Plan my first path
              </ButtonLink>
            </div>
          </div>
          <div>
            <fieldset className="mb-6 flex flex-wrap gap-x-5 lg:mb-2">
              <legend className="float-left mr-5 py-1.5">Examples</legend>
              {EXAMPLES.map((choice) => (
                <label
                  key={choice.goal}
                  className="cursor-pointer border-b-2 border-transparent py-1.5 font-medium has-checked:border-ink has-focus-visible:outline-2"
                >
                  <input
                    type="radio"
                    name="example"
                    className="sr-only"
                    checked={choice === example}
                    onChange={() => setExample(choice)}
                  />
                  {choice.subject}
                </label>
              ))}
            </fieldset>
            <Desk>
              <BookStack modules={summarise(example.modules)} height={270} labelled />
            </Desk>
          </div>
        </div>
      </div>

      <main>
        <section id="plan" className="bg-accent text-white">
          <div className="gutter pt-10 pb-20 sm:pb-28">
            <p className="mb-16 max-w-xl text-paper lg:ml-auto lg:w-[52%]">
              Read the pile from the bottom. Each module rests on the ones below it, and a thicker
              book takes longer. These are examples we wrote. Yours is planned from your own goal.
            </p>
            <PaceDemo key={example.goal} example={example} />
          </div>
        </section>

        <section id="order">
          <div className="gutter grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
            <Heading title="Move things around. It remembers what depends on what.">
              Rename, reorder, add or remove any module or lesson. If you put something before the
              module it builds on, you are told. Try it here.
            </Heading>
            <OrderDemo key={example.goal} modules={example.modules} />
          </div>
        </section>

        <section className="bg-surface">
          <div className="gutter py-20 sm:py-28">
            <Heading title="Open a module and see the work in it.">
              Lessons, practice, projects and assessments, each with its own time estimate.
            </Heading>
            <ol className="mt-12">
              {firstModule && <ModuleDetails module={firstModule} index={0} />}
            </ol>
          </div>
        </section>

        <section id="next" className="bg-teal text-white">
          <div className="gutter grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
            <Heading title="Planning works today. Studying here comes next.">
              Self Study is still being built. You can plan, edit and schedule a path now. These
              parts are not ready yet.
            </Heading>
            <ul>
              {NEXT.map(({ title, detail }) => (
                <li key={title} className="border-t border-white/40 py-6">
                  <h3 className="font-display text-2xl leading-tight font-bold">{title}</h3>
                  <p className="mt-1 text-lg leading-snug">{detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="questions">
          <div className="gutter grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
            <h2 className="text-4xl leading-none sm:text-5xl">Before you sign up</h2>
            <div>
              {QUESTIONS.map(({ question, answer }) => (
                <details key={question} className="group border-t border-line last:border-b">
                  <summary className="flex items-center justify-between gap-4 py-5 text-lg font-semibold">
                    {question}
                    <svg
                      viewBox="0 0 16 16"
                      className="size-4 shrink-0 fill-none stroke-current stroke-2 group-open:rotate-180"
                      aria-hidden="true"
                    >
                      <path d="m2 5 6 6 6-6" />
                    </svg>
                  </summary>
                  <p className="max-w-xl pb-6">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <div className="border-b-[1.75rem] border-accent bg-wall">
        <div className="gutter grid items-end gap-10 pt-16 sm:grid-cols-[1.3fr_1fr]">
          <div className="grid gap-6 sm:pb-16">
            <h2 className="text-5xl leading-[0.95] sm:text-6xl">
              What would you learn if you knew where to start?
            </h2>
            <div>
              <ButtonLink to="/sign-up" className="min-h-13 px-6 text-lg">
                Create an account
              </ButtonLink>
            </div>
          </div>
          <BookStack modules={summarise(EXAMPLES[2]?.modules ?? [])} height={230} />
        </div>
      </div>
      <footer className="bg-accent text-white">
        <div className="gutter flex flex-wrap items-baseline justify-between gap-x-10 gap-y-3 pt-6 pb-12">
          <p className="font-display text-2xl font-extrabold">Self Study</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7">
            {SECTIONS.map(({ id, label }) => (
              <a key={id} href={`#${id}`} className="py-2 hover:underline">
                {label}
              </a>
            ))}
            <Link to="/sign-in" className="py-2 hover:underline">
              Sign in
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
