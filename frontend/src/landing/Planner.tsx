import { useId, useState } from "react";

import { calendarDate, duration, isoDate, plural } from "../learning/format";
import { summarise } from "../learning/order";
import { Step } from "../learning/Step";
import { EXAMPLES, type Example } from "./examples";

interface Props {
  example: Example;
  onChoose: (example: Example) => void;
}

/** Plans an example in the browser. Real paths are planned by the server. */
export function Planner({ example, onChoose }: Props) {
  const [daily, setDaily] = useState(45);
  const [today] = useState(() => new Date());
  const sliderId = useId();

  const modules = summarise(example.modules);
  const dayAfter = (count: number) =>
    modules.slice(0, count).reduce((sum, { minutes }) => sum + minutes, 0) / daily;
  const total = modules.reduce((sum, { minutes }) => sum + minutes, 0);
  const days = Math.ceil(total / daily);
  const finish = new Date(today);
  finish.setDate(finish.getDate() + days - 1);

  return (
    <div className="overflow-hidden rounded-panel border border-line bg-card shadow-[0_24px_70px_rgb(37_54_43/0.14)] md:grid md:grid-cols-[19rem_1fr]">
      <div className="grid content-start gap-8 border-line bg-paper p-6 max-md:border-b sm:p-8 md:border-r">
        <fieldset>
          <legend className="mb-3 font-semibold">Pick an example</legend>
          <div className="grid gap-2 max-md:grid-cols-2">
            {EXAMPLES.map((choice) => (
              <label
                key={choice.goal}
                className="flex min-h-11 cursor-pointer items-center rounded-control border border-line bg-card px-3.5 py-2 leading-tight font-medium transition-colors hover:border-control has-checked:border-accent has-checked:bg-sage has-focus-visible:outline-3 has-focus-visible:outline-amber-ink"
              >
                <input
                  type="radio"
                  name="example"
                  className="sr-only"
                  checked={choice === example}
                  onChange={() => onChoose(choice)}
                />
                {choice.subject}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor={sliderId} className="font-semibold">
            {daily} minutes a day
          </label>
          <input
            id={sliderId}
            type="range"
            min={15}
            max={120}
            step={15}
            value={daily}
            onChange={(event) => setDaily(Number(event.target.value))}
            className="mt-1 h-11 w-full accent-accent"
          />
        </div>
      </div>
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <h2 className="max-w-md text-3xl leading-tight">{example.goal}</h2>
          <output htmlFor={sliderId} className="text-muted">
            <span className="font-semibold text-ink">{plural(days, "day")}</span>, ending{" "}
            {calendarDate(isoDate(finish))}
          </output>
        </div>
        <ol key={example.goal} className="mt-6">
          {modules.map(({ id, title, minutes }, index) => {
            const first = Math.floor(dayAfter(index)) + 1;
            const last = Math.ceil(dayAfter(index + 1));
            return (
              <li
                key={id}
                className="flex animate-rise items-center gap-4 border-t border-line py-3"
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <Step index={index} />
                <p className="min-w-0 flex-1 leading-tight font-semibold">
                  {title}
                  <span className="block pt-0.5 text-base font-normal text-muted">
                    {duration(minutes)}
                  </span>
                </p>
                <p className="shrink-0 text-base text-muted tabular-nums">
                  {last > first ? `Days ${first} to ${last}` : `Day ${first}`}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
