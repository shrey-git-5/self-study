import { Link } from "react-router";

import { Page } from "../components/Page";
import { StartTopic } from "../components/StartTopic";
import { AREAS, CATEGORIES } from "../learning/areas";

/** Topics to start from. Choosing one leads to the questions about aim and time. */
export function Explore() {
  return (
    <Page title="Explore">
      <div className="mb-10 max-w-3xl">
        <StartTopic />
      </div>
      <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {CATEGORIES.map((area) => {
          const { label, picture, topics } = AREAS[area];
          return (
            <li
              key={area}
              className="flex flex-col overflow-hidden rounded-panel border border-line bg-card"
            >
              <img src={picture} alt="" loading="lazy" className="aspect-16/9 w-full bg-picture object-cover" />
              <div className="p-5">
                <h2 className="mb-3 text-2xl leading-tight">{label}</h2>
                <ul className="flex flex-wrap gap-2">
                  {topics.map((topic) => (
                    <li key={topic}>
                      <Link
                        to="/goals/new"
                        state={{ area, topic }}
                        viewTransition
                        className="inline-flex min-h-10 items-center rounded-control border border-line px-3 text-base hover:border-accent hover:bg-sage"
                      >
                        {topic}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
