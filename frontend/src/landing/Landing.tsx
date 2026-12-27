import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router";

import { LANGUAGES } from "../api/learning";
import { ButtonLink } from "../components/ButtonLink";
import { Courtyard } from "../components/Courtyard";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { AREAS } from "../learning/areas";
import { ModuleDetails } from "../learning/ModuleDetails";
import { EXAMPLES } from "./examples";
import { OrderDemo } from "./OrderDemo";
import { Planner } from "./Planner";

const SECTIONS = [
  { id: "plan", label: "How it works" },
  { id: "subjects", label: "Subjects" },
  { id: "next", label: "What is coming" },
  { id: "questions", label: "Questions" },
];

const NEXT = [
  {
    title: "Lessons in one place",
    detail: "Videos from YouTube, readings with their sources, and exercises that suit the subject.",
  },
  {
    title: "A record of your work",
    detail: "Pick up where you stopped. Progress counts only what you finish.",
  },
  {
    title: "Help while you study",
    detail: "Ask for a simpler explanation, another example or a quick check of what you know.",
  },
];

const QUESTIONS = [
  {
    question: "Who is it for?",
    answer:
      "People aged 18 and over: college and university students, graduates, professionals and anyone studying on their own. You confirm your age when you create an account.",
  },
  {
    question: "What do I need to start?",
    answer:
      "An email address and something you want to learn. You also choose your level now, the time you have each day and a language.",
  },
  {
    question: "Does it work for every subject?",
    answer:
      "You can ask for any subject. The plan will be better for some than for others, so every path starts as a draft that you read and change before you use it.",
  },
  {
    question: "Who writes the path?",
    answer:
      "Google's Gemini drafts it from your answers. It can be wrong. If you follow a set syllabus, check the draft against it.",
  },
  {
    question: "What is sent to the AI service?",
    answer:
      "What you want to learn, and your answers about your stage, purpose, level and time. Your name and email address are not sent.",
  },
  {
    question: "Can I study in my own language?",
    answer: `You can ask for a path in any of these: ${Object.values(LANGUAGES).join(", ")}.`,
  },
];

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid max-w-xl content-start gap-4">
      <h2 className="text-4xl leading-[1.08] sm:text-5xl">{title}</h2>
      <p className="text-lg text-muted">{children}</p>
    </div>
  );
}

function Hero() {
  return (
    <div className="relative isolate bg-sky pb-72 sm:pb-80 lg:min-h-[52rem] lg:pb-0">
      <Courtyard
        shared
        focus={0.9}
        className="absolute inset-0 -z-10 max-lg:top-auto max-lg:h-[26rem] max-lg:[mask-image:linear-gradient(transparent,black_35%)]"
      />
      <header className="gutter py-4">
        <div className="flex items-center gap-x-6 rounded-panel bg-card/95 py-2 pr-2 pl-4">
          <Logo />
          <nav aria-label="Main" className="ml-auto hidden gap-7 lg:flex">
            {SECTIONS.map(({ id, label }) => (
              <a key={id} href={`#${id}`} className="py-2 font-medium hover:text-accent">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-x-5 max-lg:ml-auto lg:ml-2">
            <Link to="/sign-in" viewTransition className="py-2.5 font-semibold hover:text-accent max-sm:pr-3">
              Sign in
            </Link>
            <ButtonLink to="/sign-up" className="max-sm:hidden">
              Create an account
            </ButtonLink>
          </div>
        </div>
      </header>
      <div className="gutter pt-10 sm:pt-16 lg:pt-20">
        <div className="grid max-w-xl animate-rise gap-6">
          <h1 className="text-[clamp(3.75rem,8vw,6.5rem)] leading-[0.95] tracking-[-0.035em]">
            Learn with direction.
          </h1>
          <p className="max-w-md text-xl leading-relaxed">
            Choose anything you want to understand, from organic chemistry to pottery. Get a path
            in the right order, planned around the time you have.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/sign-up" className="min-h-13 px-6 text-lg">
              Create my learning path
              <Icon name="arrow" className="size-5" />
            </ButtonLink>
            <a
              href="#plan"
              className="inline-flex min-h-13 items-center rounded-control border border-control bg-card px-6 text-lg font-semibold hover:bg-sage"
            >
              Try an example
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Landing() {
  const [example, setExample] = useState(EXAMPLES[0]);
  const firstModule = example.modules[0];

  useEffect(() => {
    document.title = "Self Study: learn with direction";
  }, []);

  return (
    <>
      <Hero />
      <main>
        <section id="plan" className="gutter relative -mt-24 scroll-mt-6 lg:-mt-32">
          <Planner example={example} onChoose={setExample} />
          <p className="mt-4 text-center text-base text-muted">
            We wrote these examples. Yours is planned from your own goal.
          </p>
        </section>

        <section className="gutter grid gap-12 py-24 sm:py-32 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
          <div className="reveal">
            <Heading title="Change the plan. It keeps track of what builds on what.">
              Rename, reorder, add or remove anything. If you put a module before one it needs, you
              are told. Try moving one here.
            </Heading>
          </div>
          <div className="reveal">
            <OrderDemo key={example.goal} modules={example.modules} />
          </div>
        </section>

        <section className="border-y border-line bg-card">
          <div className="gutter grid gap-12 py-24 sm:py-32 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
            <div className="reveal lg:order-last">
              <Heading title="Know what each step asks of you.">
                Every module lists its lessons, practice and projects, each with its own time. A
                chemistry path has problems to solve. An architecture path has plans to draw.
              </Heading>
            </div>
            <ol className="reveal lg:pt-2">
              {firstModule && <ModuleDetails module={firstModule} index={0} />}
            </ol>
          </div>
        </section>

        <section id="subjects" className="gutter py-24 sm:py-32">
          <div className="reveal">
            <Heading title="For whatever you are curious about.">
              A degree subject, an exam, a skill for work or something just for you. Your course or
              job does not decide what you can study here.
            </Heading>
          </div>
          <ul className="reveal mt-12 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
            {Object.values(AREAS).map(({ label, icon, topics }) => (
              <li key={label} className="border-t border-line py-6">
                <Icon name={icon} className="size-8 text-accent" />
                <h3 className="mt-4 font-display text-2xl leading-tight font-medium">{label}</h3>
                <p className="mt-1 text-muted">{topics}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="next" className="bg-accent-strong text-paper">
          <div className="gutter grid gap-12 py-24 sm:py-32 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
            <div className="grid max-w-xl content-start gap-4">
              <h2 className="text-4xl leading-[1.08] sm:text-5xl">
                Planning works today. Studying here comes next.
              </h2>
              <p className="text-lg text-sage">
                Self Study is still being built. You can create, change and schedule a path now.
                These parts are not ready yet.
              </p>
            </div>
            <ul>
              {NEXT.map(({ title, detail }) => (
                <li key={title} className="border-t border-paper/25 py-6">
                  <h3 className="font-display text-2xl leading-tight font-medium">{title}</h3>
                  <p className="mt-1 text-lg text-sage">{detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="questions"
          className="gutter grid gap-12 py-24 sm:py-32 lg:grid-cols-[1fr_1.15fr] lg:gap-20"
        >
          <h2 className="text-4xl leading-[1.08] sm:text-5xl">Before you sign up</h2>
          <div>
            {QUESTIONS.map(({ question, answer }) => (
              <details key={question} className="group border-t border-line last:border-b">
                <summary className="flex items-center justify-between gap-4 py-5 text-lg font-semibold">
                  {question}
                  <Icon
                    name="plus"
                    className="size-5 text-accent transition-transform group-open:rotate-45"
                  />
                </summary>
                <p className="max-w-xl pb-6 text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <div className="relative isolate bg-sky">
        <Courtyard className="absolute inset-0 -z-10 max-md:top-auto max-md:h-72 max-md:[mask-image:linear-gradient(transparent,black_35%)]" />
        <div className="gutter grid content-center gap-6 pt-20 pb-80 md:min-h-[34rem] md:py-20">
          <h2 className="max-w-md text-5xl leading-none sm:text-6xl">Take the first step.</h2>
          <div>
            <ButtonLink to="/sign-up" className="min-h-13 px-6 text-lg">
              Create an account
            </ButtonLink>
          </div>
        </div>
      </div>
      <footer className="bg-accent-strong text-paper">
        <div className="gutter flex flex-wrap items-center justify-between gap-x-10 gap-y-3 py-10">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7">
            {SECTIONS.map(({ id, label }) => (
              <a key={id} href={`#${id}`} className="py-2 hover:underline">
                {label}
              </a>
            ))}
            <Link to="/sign-in" viewTransition className="py-2 hover:underline">
              Sign in
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
