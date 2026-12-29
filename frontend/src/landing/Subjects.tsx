import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { Button } from "../components/Button";
import { TopicSearch } from "../components/TopicSearch";
import { AREAS, areaOf, CATEGORIES } from "../learning/areas";
import { remember } from "../learning/wanted";

/** Starts the first questions from the public site. The choice is kept while the account is made. */
export function Subjects() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  return (
    <section id="subjects" className="gutter scroll-mt-6 pt-20 pb-24 sm:pt-28 sm:pb-32">
      <h2 className="text-center text-4xl leading-[1.08] sm:text-5xl">What do you want to learn today?</h2>
      <form
        className="mx-auto mt-8 grid max-w-2xl items-start gap-3 sm:grid-cols-[1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          const topic = text.trim();
          if (topic) remember({ area: areaOf(topic), topic });
          void navigate("/sign-up", { viewTransition: true });
        }}
      >
        <TopicSearch
          label="Type what you want to learn"
          placeholder="Try stock trading, SQL or sourdough"
          value={text}
          onChange={setText}
        />
        <Button type="submit" className="min-h-14">
          Start learning
        </Button>
      </form>
      <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-5">
        {CATEGORIES.map((key) => (
          <li key={key} className="reveal">
            <Link
              to="/sign-up"
              viewTransition
              onClick={() => remember({ area: key, topic: "" })}
              className="group flex h-full flex-col overflow-hidden rounded-panel border border-line bg-card transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-1 hover:border-accent hover:shadow-[0_12px_28px_rgb(37_54_43/0.12)]"
            >
              <span className="block overflow-hidden bg-picture">
                <img
                  src={AREAS[key].picture}
                  alt=""
                  loading="lazy"
                  className="aspect-4/3 w-full object-cover transition-[scale] duration-500 group-hover:scale-106"
                />
              </span>
              <span className="px-4 py-3 leading-snug font-semibold">{AREAS[key].label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-center text-muted">
        These are places to start. You can type anything else you want to learn.
      </p>
    </section>
  );
}
