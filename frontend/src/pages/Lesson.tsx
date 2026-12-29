import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router";

import { ApiError } from "../api/client";
import { getPath, isWorking, LESSON_KINDS, type Path, PATH_LEVELS } from "../api/learning";
import { findVideos, getStudy, saveProgress, type Study } from "../api/study";
import { useLoaded } from "../auth/useLoaded";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { Icon } from "../components/Icon";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";
import { duration } from "../learning/format";
import { usePolled } from "../learning/usePolled";
import { Player, type PlayerControls } from "../study/Player";
import { StudyPanel } from "../study/StudyPanel";
import { VideoChoice, youtubeUrl } from "../study/VideoChoice";

/** A video this close to its end counts as watched, so it starts from the beginning again. */
const NEARLY_OVER_S = 20;

const isBusy = ({ jobs }: Study) => Object.values(jobs).some(isWorking);

/** The lessons before and after this one. */
function neighbours(path: Path | null, lessonId: number) {
  const lessons = path?.modules.flatMap((module) => module.lessons) ?? [];
  const index = lessons.findIndex(({ id }) => id === lessonId);
  return {
    number: index + 1,
    count: lessons.length,
    previous: lessons[index - 1],
    next: index < 0 ? undefined : lessons[index + 1],
  };
}

function LessonPage({ study, reload }: { study: Study; reload: () => void }) {
  const { lesson, progress } = study;
  const loadPath = useCallback(() => getPath(lesson.path_id), [lesson.path_id]);
  const { data: path } = useLoaded<Path>(loadPath);
  const { number, count, previous, next } = neighbours(path, lesson.id);

  const chosen = study.videos.find(({ is_chosen }) => is_chosen)?.video ?? null;
  const [changing, setChanging] = useState(false);
  const controls = useRef<PlayerControls>(null);
  const player = useRef<HTMLDivElement>(null);
  // Saving the place must not start the video again.
  const [place] = useState(progress.position_seconds);
  const [first] = useState(chosen?.youtube_id);
  // A test result links to a moment of the video that its notes are from.
  const [search] = useSearchParams();
  const linkedTo = search.get("video") === chosen?.youtube_id ? Number(search.get("at")) : 0;
  const resumesAt =
    linkedTo ||
    (chosen && chosen.youtube_id === first && place < chosen.seconds - NEARLY_OVER_S ? place : 0);

  useEffect(() => {
    // Records when the lesson was opened, so that the dashboard can offer it again.
    void saveProgress(lesson.id, {}).catch(() => undefined);
  }, [lesson.id]);

  const completing = useSubmit(async () => {
    await saveProgress(lesson.id, { completed: !progress.completed });
    reload();
  });
  const savePlace = useCallback(
    (seconds: number) => {
      void saveProgress(lesson.id, { position_seconds: seconds }).catch(() => undefined);
    },
    [lesson.id],
  );

  useEffect(() => {
    document.title = `${lesson.title} · Self Study`;
  }, [lesson.title]);

  const isWatching = chosen && !changing;
  return (
    <div className="mx-auto w-full max-w-[96rem] px-5 py-6 sm:px-8">
      <Link
        to={`/paths/${lesson.path_id}`}
        className="inline-flex min-h-11 items-center gap-3 hover:text-accent"
      >
        <Icon name="back" className="size-5" />
        {path?.title ?? "Back to the path"}
      </Link>
      <div className="mb-6 grid max-w-4xl gap-2">
        <h1 className="text-4xl leading-tight sm:text-5xl">{lesson.title}</h1>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-muted">
          <span className="font-semibold text-amber-ink">{PATH_LEVELS[lesson.level]}</span>
          {lesson.kind !== "lesson" && <span>{LESSON_KINDS[lesson.kind]}</span>}
          {number > 0 && (
            <span>
              Lesson {number} of {count}
            </span>
          )}
          <span>About {duration(lesson.estimated_minutes)}</span>
        </p>
        {lesson.description && <p className="text-lg">{lesson.description}</p>}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="grid min-w-0 gap-6">
          {isWatching ? (
            <div ref={player} className="grid scroll-mt-6 gap-3">
              <Player
                key={chosen.youtube_id}
                video={chosen}
                start={resumesAt}
                controlsRef={controls}
                onPlace={savePlace}
              />
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
                <div>
                  <h2 className="font-sans text-lg font-semibold tracking-normal">{chosen.title}</h2>
                  <p className="text-base text-muted">
                    {chosen.channel} on{" "}
                    <a
                      href={youtubeUrl(chosen)}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4"
                    >
                      YouTube
                    </a>
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setChanging(true)}>
                  Choose another video
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              {chosen && (
                <div>
                  <Button variant="text" onClick={() => setChanging(false)}>
                    Back to the video
                  </Button>
                </div>
              )}
              <VideoChoice
                study={study}
                reload={reload}
                onChosen={() => {
                  setChanging(false);
                  reload();
                }}
              />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
            <Button
              variant={progress.completed ? "secondary" : "primary"}
              busy={completing.busy}
              onClick={() => void completing.run()}
              aria-pressed={progress.completed}
            >
              <Icon name="check" className="size-5" />
              {progress.completed ? "Completed" : "Mark as completed"}
            </Button>
            <div className="ml-auto flex flex-wrap gap-3">
              {previous && (
                <ButtonLink
                  variant="secondary"
                  to={`/lessons/${previous.id}`}
                  aria-label={`Previous lesson: ${previous.title}`}
                >
                  Previous
                </ButtonLink>
              )}
              {next && (
                <ButtonLink
                  variant={progress.completed ? "primary" : "secondary"}
                  to={`/lessons/${next.id}`}
                  aria-label={`Next lesson: ${next.title}`}
                >
                  Next lesson
                </ButtonLink>
              )}
            </div>
            {completing.error && <Notice tone="error">{completing.error.message}</Notice>}
          </div>
        </div>
        <StudyPanel
          study={study}
          video={chosen}
          reload={reload}
          timeNow={() => controls.current?.time() ?? null}
          onSeek={(seconds) => {
            controls.current?.seek(seconds);
            player.current?.scrollIntoView({ block: "nearest" });
          }}
        />
      </div>
    </div>
  );
}

/** The first visit starts the search for videos by itself. Later visits show what was found. */
async function openLesson(id: number): Promise<Study> {
  const study = await getStudy(id);
  if (study.videos.length || study.jobs.videos) return study;
  try {
    await findVideos(id);
  } catch (caught) {
    // The page is useful without videos. Its button to look for them says what is wrong.
    if (!(caught instanceof ApiError)) throw caught;
    return study;
  }
  return getStudy(id);
}

export function Lesson() {
  const { id } = useParams();
  return <LoadedLesson key={id} id={Number(id)} />;
}

function LoadedLesson({ id }: { id: number }) {
  const load = useCallback(() => openLesson(id), [id]);
  const { data, error, reload } = usePolled(load, isBusy);
  if (error?.status === 404) return <Navigate to="/learning" replace />;
  if (!data) {
    return (
      <Page title="Your lesson">
        {error ? (
          <Notice tone="error">{error.message}</Notice>
        ) : (
          <p className="text-muted">Loading</p>
        )}
      </Page>
    );
  }
  return <LessonPage study={data} reload={reload} />;
}
