import { useState } from "react";

import type { Module } from "../api/learning";
import { cloth } from "../learning/books";
import { duration } from "../learning/format";
import { MoveButtons } from "../learning/MoveButtons";
import { moveModule, summarise } from "../learning/order";

/** Reorders an example in the browser only. The real editor saves each change. */
export function OrderDemo({ modules: initial }: { modules: Module[] }) {
  const [modules, setModules] = useState(initial);
  const place = new Map(modules.map(({ id }, index) => [id, index]));
  const minutes = new Map(summarise(modules).map((module) => [module.id, module.minutes]));

  return (
    <ol>
      {modules.map((module, index) => {
        const early = modules.filter(
          ({ id }) => module.requires.includes(id) && (place.get(id) ?? 0) > index,
        );
        return (
          <li key={module.id} className="border-t border-line py-3 last:border-b">
            <div className="flex items-center gap-4">
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-[3px] font-display text-xl font-extrabold ${cloth(module.id - 1).cover}`}
              >
                {index + 1}
              </span>
              <p className="min-w-0 flex-1 leading-tight font-semibold">
                {module.title}
                <span className="block text-base font-normal text-muted">
                  {duration(minutes.get(module.id) ?? 0)}
                </span>
              </p>
              <MoveButtons
                name={module.title}
                canMoveUp={index > 0}
                canMoveDown={index < modules.length - 1}
                onMove={(step) => setModules(moveModule(modules, index, step))}
              />
            </div>
            <div aria-live="polite">
              {early.length > 0 && (
                <p className="mt-2 ml-14 text-danger">
                  Builds on {early.map(({ title }) => `"${title}"`).join(" and ")}, which now comes
                  later.
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
