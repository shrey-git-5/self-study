import { useId, useState } from "react";

import type { Module } from "../api/learning";
import { cloth } from "../learning/books";
import { calendarDate, duration, isoDate, plural } from "../learning/format";
import { summarise } from "../learning/order";

/** Which module each day starts in, studying the same time every day. */
function planDays(modules: Module[], daily: number): number[] {
  const minutes = summarise(modules).flatMap((module, index) =>
    Array.from({ length: module.minutes }, () => index),
  );
  return minutes.filter((_, minute) => minute % daily === 0);
}

export function PaceDemo({ example }: { example: { goal: string; modules: Module[] } }) {
  const [daily, setDaily] = useState(45);
  const [today] = useState(() => new Date());
  const sliderId = useId();
  const days = planDays(example.modules, daily);
  const total = summarise(example.modules).reduce((sum, { minutes }) => sum + minutes, 0);
  const finish = new Date(today);
  finish.setDate(finish.getDate() + days.length - 1);

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
      <div className="grid gap-6">
        <h2 className="text-4xl leading-none sm:text-5xl">Your day sets the date.</h2>
        <p className="max-w-lg text-lg leading-snug">
          "{example.goal}" is {duration(total)} of work. Choose what you can give it each day. A
          date you can keep is better than one you cannot.
        </p>
        <div className="grid max-w-md gap-3">
          <label htmlFor={sliderId} className="text-lg font-semibold">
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
            className="h-11 w-full accent-wall focus-visible:outline-wall"
          />
        </div>
      </div>
      <div className="grid gap-6">
        <output htmlFor={sliderId}>
          <span className="block font-display text-6xl leading-none font-extrabold text-wall sm:text-7xl">
            {plural(days.length, "day")}
          </span>
          <span className="mt-2 block text-lg">
            Start today and finish on {calendarDate(isoDate(finish))}.
          </span>
        </output>
        <ol className="grid grid-cols-7 gap-1.5 sm:grid-cols-10" aria-hidden="true">
          {days.map((module, day) => (
            <li
              // Days have no identity beyond their number.
              // oxlint-disable-next-line react/no-array-index-key
              key={day}
              className={`grid h-11 place-items-center rounded-[3px] text-sm font-semibold tabular-nums outline-white/50 [&.bg-accent]:outline-1 ${
                cloth(module).cover
              }`}
            >
              {day + 1}
            </li>
          ))}
        </ol>
        <p className="text-paper">Each square is a day. The colour changes with the module.</p>
      </div>
    </div>
  );
}
