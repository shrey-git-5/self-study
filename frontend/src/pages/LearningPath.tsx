import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";

import type { ApiError } from "../api/client";
import {
  acceptPath,
  deletePath,
  generatePath,
  getPath,
  getSchedule,
  isWorking,
  LESSON_KINDS,
  type Module,
  type Path,
  type Schedule,
} from "../api/learning";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ConfirmButton } from "../components/ConfirmButton";
import { TextArea } from "../components/Field";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { calendarDate, duration, plural } from "../learning/format";
import { PathEditor } from "../learning/PathEditor";

interface Loaded {
  path: Path;
  schedule: Schedule;
}

async function load(id: number): Promise<Loaded> {
  const [path, schedule] = await Promise.all([getPath(id), getSchedule(id)]);
  return { path, schedule };
}

function usePath(id: number) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    load(id).then(setLoaded, setError);
  }, [id]);

  const reload = async () => setLoaded(await load(id));
  return { loaded, error, reload };
}

function Timing({ path, schedule }: { path: Path; schedule: Schedule }) {
  if (!schedule.finishes_on) return null;
  const { target_date, finishes_on, minutes_needed, total_minutes, days } = schedule;
  return (
    <div className="grid gap-3">
      <p>
        {duration(total_minutes)} in all. At {path.goal.daily_minutes} minutes every day, you would
        finish on {calendarDate(finishes_on)}, after {plural(days.length, "day")}.
      </p>
      {target_date && finishes_on > target_date && (
        <Notice tone="error">
          That is later than your date of {calendarDate(target_date)}.{" "}
          {minutes_needed && `Finishing by then would take about ${minutes_needed} minutes a day. `}
          You can remove lessons, or ask for a shorter version.
        </Notice>
      )}
    </div>
  );
}

function BrokenDependencies({ path }: { path: Path }) {
  if (path.broken_dependencies.length === 0) return null;
  const titles = new Map(path.modules.map((module) => [module.id, module.title]));
  return (
    <output className="grid gap-1 rounded-control bg-surface px-3 py-2.5 text-sm">
      {path.broken_dependencies.map(({ module, requires }) => (
        <p key={`${module}-${requires}`}>
          "{titles.get(module)}" now comes before "{titles.get(requires)}", which it builds on.
        </p>
      ))}
    </output>
  );
}

function ModuleDetails({ module, number }: { module: Module; number: number }) {
  return (
    <li className="grid gap-4 border-t border-line py-8 md:grid-cols-[16rem_1fr]">
      <div>
        <h3 className="text-lg font-semibold">
          {number}. {module.title}
        </h3>
        <p className="mt-1 text-sm text-muted">
          {duration(module.lessons.reduce((sum, lesson) => sum + lesson.estimated_minutes, 0))}
        </p>
      </div>
      <div className="grid gap-5">
        {module.summary && <p>{module.summary}</p>}
        <ol className="grid gap-4">
          {module.lessons.map((lesson) => (
            <li key={lesson.id} className="grid grid-cols-[1fr_auto] gap-x-4">
              <p className="font-medium">
                {lesson.title}
                {lesson.kind !== "lesson" && (
                  <span className="font-normal text-muted">, {LESSON_KINDS[lesson.kind].toLowerCase()}</span>
                )}
              </p>
              <span className="text-sm text-muted tabular-nums">
                {duration(lesson.estimated_minutes)}
              </span>
              {lesson.description && <p className="text-sm text-muted">{lesson.description}</p>}
            </li>
          ))}
        </ol>
      </div>
    </li>
  );
}

function WeekPlan({ path, schedule }: { path: Path; schedule: Schedule }) {
  const titles = new Map(
    path.modules.flatMap((module) => module.lessons.map((lesson) => [lesson.id, lesson.title])),
  );
  const weeks = Array.from({ length: Math.ceil(schedule.days.length / 7) }, (_, week) =>
    schedule.days.slice(week * 7, week * 7 + 7),
  );
  return (
    <div className="grid gap-2">
      {weeks.map((days, week) => (
        <details key={days[0]?.date} open={week === 0} className="border-t border-line py-3">
          <summary className="cursor-pointer font-medium">
            Week {week + 1}
            {days[0] && `, from ${calendarDate(days[0].date)}`}
          </summary>
          <ul className="mt-3 grid gap-2">
            {days.map((day) => (
              <li key={day.date} className="grid gap-x-4 sm:grid-cols-[8rem_1fr]">
                <span className="text-sm text-muted">
                  {calendarDate(day.date, { weekday: "short", day: "numeric", month: "short" })}
                </span>
                <span>
                  {day.sessions
                    .map(({ lesson_id, minutes }) => `${titles.get(lesson_id)} (${minutes} min)`)
                    .join(", ")}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

function ChangeRequest({ path, onDone }: { path: Path; onDone: () => void }) {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const submit = useSubmit(async () => {
    await generatePath(path.goal.id, text);
    await navigate(`/goals/${path.goal.id}`);
  });
  return (
    <form onSubmit={submit.onSubmit} className="mb-8 grid max-w-xl gap-4 bg-surface p-4">
      {submit.error && <Notice tone="error">{submit.error.message}</Notice>}
      <TextArea
        label="What should be different? (optional)"
        hint={
          path.status === "draft"
            ? "The new version replaces this draft, including your edits."
            : "The new version is a draft. This path stays until you accept it."
        }
        maxLength={300}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex gap-3">
        <Button type="submit" busy={submit.busy}>
          Make a new version
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function OtherVersion({ path }: { path: Path }) {
  if (isWorking(path.goal.latest_job)) {
    return (
      <Notice tone="info">
        A new version is being prepared.{" "}
        <Link to={`/goals/${path.goal.id}`} className="underline underline-offset-4">
          See progress
        </Link>
      </Notice>
    );
  }
  const other = path.goal.paths.find(({ id }) => id !== path.id);
  if (!other) return null;
  return (
    <Notice tone="info">
      {path.status === "draft"
        ? "This is a new draft. You are still following your current path. "
        : "There is a new draft of this path. "}
      <Link to={`/paths/${other.id}`} className="underline underline-offset-4">
        {path.status === "draft" ? "Open the current path" : "Review the draft"}
      </Link>
    </Notice>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h2 className="mb-2 font-semibold">{title}</h2>
      <ul className="grid list-disc gap-1 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function PathPage({ path, schedule, reload }: { path: Path; schedule: Schedule; reload: () => Promise<void> }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"read" | "edit" | "request">("read");
  const isDraft = path.status === "draft";
  const accepting = useSubmit(async () => {
    await acceptPath(path.id);
    await reload();
  });
  const editing = mode === "edit";

  return (
    <Page
      title={path.title}
      intro={isDraft ? `Draft for: ${path.goal.statement}` : `Goal: ${path.goal.statement}`}
      actions={
        editing ? (
          <Button onClick={() => setMode("read")}>Finish editing</Button>
        ) : (
          <>
            {isDraft && (
              <Button busy={accepting.busy} onClick={() => void accepting.run()}>
                Use this path
              </Button>
            )}
            <Button variant="secondary" onClick={() => setMode("edit")}>
              Edit
            </Button>
            <Button variant="secondary" onClick={() => setMode("request")}>
              New version
            </Button>
            {isDraft && (
              <ConfirmButton
                variant="text"
                question="Discard this draft? It cannot be brought back."
                confirmLabel="Discard"
                onConfirm={async () => {
                  await deletePath(path.id);
                  await navigate("/learning");
                }}
              >
                Discard
              </ConfirmButton>
            )}
          </>
        )
      }
    >
      {mode === "request" && <ChangeRequest path={path} onDone={() => setMode("read")} />}
      <div className="grid gap-6 pb-8">
        {accepting.error && <Notice tone="error">{accepting.error.message}</Notice>}
        <OtherVersion path={path} />
        <BrokenDependencies path={path} />
        {!editing && <p className="max-w-2xl">{path.overview}</p>}
        <Timing path={path} schedule={schedule} />
        {!editing && (
          <div className="grid gap-6 sm:grid-cols-2">
            <List title="You will be able to" items={path.objectives} />
            <List title="Before you start" items={path.prerequisites} />
          </div>
        )}
      </div>
      <h2 className="sr-only">Modules</h2>
      {editing ? (
        <PathEditor path={path} onSaved={reload} />
      ) : (
        <>
          <ol>
            {path.modules.map((module, index) => (
              <ModuleDetails key={module.id} module={module} number={index + 1} />
            ))}
          </ol>
          {schedule.days.length > 0 && (
            <section>
              <h2 className="mt-4 mb-4 text-xl font-semibold">Week by week</h2>
              <p className="mb-4 text-sm text-muted">
                Counted from today, studying {path.goal.daily_minutes} minutes every day.
              </p>
              <WeekPlan path={path} schedule={schedule} />
            </section>
          )}
        </>
      )}
    </Page>
  );
}

export function LearningPath() {
  const { id } = useParams();
  return <LoadedPath key={id} id={Number(id)} />;
}

function LoadedPath({ id }: { id: number }) {
  const { loaded, error, reload } = usePath(id);
  if (error?.status === 404) return <Navigate to="/learning" replace />;
  if (error) return <Notice tone="error">{error.message}</Notice>;
  if (!loaded) return <p className="text-muted">Loading</p>;
  return <PathPage {...loaded} reload={reload} />;
}
