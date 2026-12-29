import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router";

import { LANGUAGES } from "../api/learning";
import { ButtonLink } from "../components/ButtonLink";
import { Courtyard } from "../components/Courtyard";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { ModuleDetails } from "../learning/ModuleDetails";
import { EXAMPLES } from "./examples";
import { Film } from "./Film";
import { OrderDemo } from "./OrderDemo";
import { Planner } from "./Planner";
import { Subjects } from "./Subjects";

const SECTIONS = [
  { id: "subjects", label: "Subjects" },
  { id: "plan", label: "How it works" },
  { id: "lessons", label: "Lessons" },
  { id: "questions", label: "Questions" },
];

const LESSON = [
  {
    title: "Videos from YouTube",
    detail: "Up to five that teach each lesson, starting with popular ones, with the reason. You can also search or paste a link.",
  },
  {
    title: "A summary and notes",
    detail: "A summary of the whole video, and handwritten-style notes to keep as a PDF.",
  },
  {
    title: "Someone to ask",
    detail: "Get a simpler explanation or another example without leaving the lesson.",
  },
  {
    title: "Tests that show what to go over again",
    detail: "Basic, medium and advanced questions, then your score, your weak points and what to study.",
  },
];

const QUESTIONS = [
  {
    question: "Who is it for?",
    answer:
      "Anyone aged 18 or over: working people, homemakers, business owners, students, job seekers and retired people. You confirm your age when you create an account.",
  },
  {
    question: "What do I need to start?",
    answer:
      "An email address and something you want to learn. You also choose your level now, the time you have each day and a language.",
  },
  {
    question: "Does it work for every subject?",
    answer:
      "You can ask for any subject. The plan will be better for some than for others, and you can change any part of a path.",
  },
  {
    question: "Who writes the path?",
    answer:
      "Google's Gemini drafts it from your answers. It can be wrong. If you follow a set syllabus, check the draft against it.",
  },
  {
    question: "What is sent to the AI service?",
    answer:
      "What you want to learn, your aim, level and time, the video you ask notes for, and the questions you type. Your name, email address and what you say about yourself are not sent.",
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
        <div className="grid max-w-3xl animate-rise gap-6">
          <h1 className="text-[clamp(3.25rem,7vw,5.75rem)] leading-[0.95] tracking-[-0.035em]">
            Learn anything, with direction.
          </h1>
          <p className="max-w-md text-xl leading-relaxed">
            One thing today, a skill for work or a whole subject. Say what you want to learn and
            get a path in the right order, planned around the time you have.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/sign-up" className="min-h-13 px-6 text-lg">
              Start learning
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
    document.title = "Self Study: learn anything, with direction";
  }, []);

  return (
    <>
      <Hero />
      <main>
        <section className="gutter relative -mt-24 lg:-mt-32">
          <div className="reveal mx-auto max-w-4xl">
            <Film />
          </div>
        </section>
        <Subjects />
        <section id="plan" className="gutter scroll-mt-6">
          <h2 className="mb-8 text-center text-4xl leading-[1.08] sm:text-5xl">
            See how a path is planned.
          </h2>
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
                cooking path has dishes to make. A data path has real tables to work on.
              </Heading>
            </div>
            <ol className="reveal lg:pt-2">
              {firstModule && <ModuleDetails module={firstModule} index={0} />}
            </ol>
          </div>
        </section>

        <section id="lessons" className="bg-accent-strong text-paper">
          <div className="gutter grid gap-12 py-24 sm:py-32 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
            <div className="grid max-w-xl content-start gap-4">
              <h2 className="text-4xl leading-[1.08] sm:text-5xl">
                Everything for a lesson, on one page.
              </h2>
              <p className="text-lg text-sage">
                Watch, read, ask and check yourself without looking for the next tab.
              </p>
            </div>
            <ul>
              {LESSON.map(({ title, detail }) => (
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
