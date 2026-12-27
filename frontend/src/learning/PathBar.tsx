import type { ModuleSummary } from "../api/learning";

/** A path as one bar. Each module takes the share of it that it takes of the study time. */
export function PathBar({ modules }: { modules: ModuleSummary[] }) {
  return (
    <div className="flex h-2.5 gap-1" aria-hidden="true">
      {modules.map(({ id, minutes }, index) => (
        <span
          key={id}
          className={`min-w-1.5 rounded-full ${index % 2 ? "bg-amber" : "bg-accent"}`}
          style={{ flex: `${minutes} 1 0` }}
        />
      ))}
    </div>
  );
}
