import { type ReactNode, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";

import type { ApiError } from "../api/client";
import {
  acceptPath,
  deletePath,
  generatePath,
  getPath,
  getSchedule,
  type Goal,
  isWorking,
  type Path,
  type Schedule,
  setPace,
} from "../api/learning";
import { openPathTest } from "../api/study";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { ConfirmButton } from "../components/ConfirmButton";
import { Select, TextArea } from "../components/Field";
import { Icon } from "../components/Icon";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { Progress } from "../components/Progress";
import { pictureOf } from "../learning/areas";
import { calendarDate, duration, plural } from "../learning/format";
import { LevelList } from "../learning/LevelList";
import { paceOptions } from "../learning/pace";
import { PathEditor } from "../learning/PathEditor";
import { tint } from "../learning/tints";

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
  const { finishes_on, total_minutes, days } = schedule;
  if (!total_minutes) return null;
  if (!finishes_on) return <p className="text-ink">{duration(total_minutes)} in all, at your own pace.</p>;
  return (
    <p className="text-ink">
      {duration(total_minutes)} in all. At {path.goal.daily_minutes} minutes every day, you would
      finish on {calendarDate(finishes_on)}, after {plural(days.length, "day")}.
    </p>
  );
}

function Late({ schedule }: { schedule: Schedule }) {
  const { target_date, finishes_on, minutes_needed } = schedule;
  if (!target_date || !finishes_on || finishes_on <= target_date) return null;
  return (
    <Notice tone="error">
      This runs past your date of {calendarDate(target_date)}.{" "}
      {minutes_needed && `Finishing by then would take about ${minutes_needed} minutes a day. `}
      You can remove lessons, or ask for a shorter version.
    </Notice>
  );
}

function BrokenDependencies({ path }: { path: Path }) {
  if (path.broken_dependencies.length === 0) return null;
  const titles = new Map(path.modules.map((module) => [module.id, module.title]));
  return (
    <output className="grid gap-1 rounded-control bg-honey px-4 py-3 text-base">
      {path.broken_dependencies.map(({ module, requires }) => (
        <p key={`${module}-${requires}`}>
          "{titles.get(module)}" now comes before "{titles.get(requires)}", which it builds on.
        </p>
      ))}
    </output>
  );
}

function PaceForm({ goal, onSaved }: { goal: Goal; onSaved: () => Promise<void> }) {
  const [value, setValue] = useState(String(goal.daily_minutes ?? "flexible"));
  const saving = useSubmit(async () => {
    await setPace(goal.id, value === "flexible" ? null : Number(value));
    await onSaved();
  });
  const options = Object.fromEntries(
    Object.entries(paceOptions(goal.daily_minutes)).map(([key, { label }]) => [key, label]),
  );
  return (
    <form onSubmit={saving.onSubmit} className="mt-3 mb-6 grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-52">
          <Select label="Study time" options={options} value={value} onSelect={setValue} />
        </div>
        <Button type="submit" variant="secondary" busy={saving.busy}>
          Update dates
        </Button>
      </div>
      <p className="text-muted">
        {goal.daily_minutes
          ? "Counted from today, studying every day."
          : "Your time is flexible, so there are no dates. Choose a daily time to see them."}
      </p>
      {saving.error && <Notice tone="error">{saving.error.message}</Notice>}
    </form>
  );
}

function WeekPlan({ path, schedule }: { path: Path; schedule: Schedule }) {
  const lessons = new Map(
    path.modules.flatMap((module, index) =>
      module.lessons.map((lesson) => [lesson.id, { title: lesson.title, cover: tint(index) }]),
    ),
  );
  const weeks = Array.from({ length: Math.ceil(schedule.days.length / 7) }, (_, week) =>
    schedule.days.slice(week * 7, week * 7 + 7),
  );
  return (
    <div>
      {weeks.map((days, week) => (
        <details key={days[0]?.date} open={week === 0} className="border-t border-line py-4">
          <summary className="text-lg font-semibold">
            Week {week + 1}
            {days[0] && `, from ${calendarDate(days[0].date)}`}
          </summary>
          <ul className="mt-4 grid gap-1.5">
            {days.map((day) => (
              <li key={day.date} className="grid gap-x-4 gap-y-1 sm:grid-cols-[7.5rem_1fr]">
                <span className="self-center text-muted">
                  {calendarDate(day.date, { weekday: "short", day: "numeric", month: "short" })}
                </span>
                <ul className="flex min-w-0 gap-1">
                  {day.sessions.map(({ lesson_id, minutes }) => {
                    const lesson = lessons.get(lesson_id);
                    const label = `${lesson?.title}, ${minutes} min`;
                    return (
                      <li
                        key={lesson_id}
                        title={label}
                        className={`min-w-0 truncate rounded-control px-3 py-2 leading-snug ${lesson?.cover}`}
                        style={{ flex: `${minutes} 1 0` }}
                      >
                        {label}
                      </li>
                    );
                  })}
                </ul>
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
    <form onSubmit={submit.onSubmit} className="mb-8 grid max-w-xl gap-4 rounded-panel border border-line bg-card p-5">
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
      <h2 className="mb-2 text-2xl leading-tight">{title}</h2>
      <ul className="grid list-disc gap-1 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** What the path is, and the two ways to begin. */
function Banner({ path, children }: { path: Path; children: ReactNode }) {
  return (
    <section className="relative isolate mb-8 overflow-hidden rounded-panel border border-line bg-picture">
      <img
        src={pictureOf(path.goal.area)}
        alt=""
        className="absolute inset-y-0 right-0 -z-10 h-full w-[46%] object-cover [mask-image:linear-gradient(to_right,transparent,black_30%)] max-md:hidden"
      />
      <div className="grid gap-4 p-6 sm:p-9 md:w-[60%]">
        <h1 className="text-4xl leading-[1.05] sm:text-5xl">{path.title}</h1>
        {path.overview && <p className="text-lg leading-snug">{path.overview}</p>}
        {children}
      </div>
    </section>
  );
}

function PathPage({ path, schedule, reload }: { path: Path; schedule: Schedule; reload: () => Promise<void> }) {
  const navigate = useNavigate();
  const fresh: boolean = useLocation().state?.fresh ?? false;
  const [mode, setMode] = useState<"read" | "edit" | "request">("read");
  const isDraft = path.status === "draft";
  const accepting = useSubmit(async () => {
    await acceptPath(path.id);
    await reload();
  });
  const lessons = path.modules.flatMap((module) => module.lessons);
  const done = lessons.filter(({ completed }) => completed).length;
  const next = lessons.find(({ completed }) => !completed);
  const testing = useSubmit(async () => {
    const test = await openPathTest(path.id, next && !done ? "start" : "final");
    await navigate(`/tests/${test.id}`);
  });
  const editing = mode === "edit";

  useEffect(() => {
    document.title = `${path.title} · Self Study`;
  }, [path.title]);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-10">
      <Banner path={path}>
        {done > 0 && (
          <div className="grid max-w-sm gap-2">
            <Progress share={done / lessons.length} className="bg-card" />
            <p>
              {done} of {plural(lessons.length, "lesson")} done
            </p>
          </div>
        )}
        {!editing && (
          <div className="mt-1 flex flex-wrap gap-3">
            {isDraft ? (
              <Button
                className="min-h-13 px-8 text-lg"
                busy={accepting.busy}
                onClick={() => void accepting.run()}
              >
                Use this path
              </Button>
            ) : (
              next && (
                <ButtonLink to={`/lessons/${next.id}`} className="min-h-13 px-8 text-lg">
                  {done ? "Continue learning" : "Start learning"}
                </ButtonLink>
              )
            )}
            {!isDraft && lessons.length > 0 && (
              <Button
                variant={next ? "secondary" : "primary"}
                className="min-h-13 px-8 text-lg"
                busy={testing.busy}
                onClick={() => void testing.run()}
              >
                {done ? "Test what I know now" : "Test what I know"}
              </Button>
            )}
          </div>
        )}
        {path.goal.area === "money" && (
          <p className="flex items-center gap-2 text-base">
            <Icon name="info" className="size-5 text-amber-ink" />
            For learning only. Not investment advice.
          </p>
        )}
      </Banner>

      <div className="mb-8 grid gap-3 empty:hidden">
        {(accepting.error ?? testing.error) && (
          <Notice tone="error">{(accepting.error ?? testing.error)?.message}</Notice>
        )}
        <OtherVersion path={path} />
        <Late schedule={schedule} />
        <BrokenDependencies path={path} />
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <Timing path={path} schedule={schedule} />
        <div className="flex flex-wrap gap-x-5">
          {editing ? (
            <Button onClick={() => setMode("read")}>Finish editing</Button>
          ) : (
            <>
              <Button variant="text" onClick={() => setMode("edit")}>
                Edit
              </Button>
              <Button variant="text" onClick={() => setMode("request")}>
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
          )}
        </div>
      </div>
      {mode === "request" && <ChangeRequest path={path} onDone={() => setMode("read")} />}

      {editing ? (
        <PathEditor path={path} onSaved={reload} />
      ) : (
        <>
          <LevelList modules={path.modules} nextId={next?.id} rising={fresh} />
          <div className="mt-14 grid gap-10 md:grid-cols-2">
            <List title="You will be able to" items={path.objectives} />
            <List title="Before you start" items={path.prerequisites} />
          </div>
          {schedule.total_minutes > 0 && (
            <section className="mt-14">
              <h2 className="text-3xl leading-tight">Week by week</h2>
              <PaceForm goal={path.goal} onSaved={reload} />
              <WeekPlan path={path} schedule={schedule} />
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function LearningPath() {
  const { id } = useParams();
  return <LoadedPath key={id} id={Number(id)} />;
}

function LoadedPath({ id }: { id: number }) {
  const { loaded, error, reload } = usePath(id);
  if (error?.status === 404) return <Navigate to="/learning" replace />;
  if (error || !loaded) {
    return (
      <Page title="Your path">
        {error ? <Notice tone="error">{error.message}</Notice> : <p className="text-muted">Loading</p>}
      </Page>
    );
  }
  return <PathPage {...loaded} reload={reload} />;
}
