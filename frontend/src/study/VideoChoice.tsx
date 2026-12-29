import { useState } from "react";

import {
  chooseVideo,
  findVideos,
  searchVideos,
  type Study,
  type Video,
} from "../api/study";
import { isWorking } from "../api/learning";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { Icon } from "../components/Icon";
import { Notice } from "../components/Notice";
import { calendarDate, clock, compactPlural } from "../learning/format";

export const youtubeUrl = ({ youtube_id }: Video) => `https://www.youtube.com/watch?v=${youtube_id}`;

interface RowProps {
  video: Video;
  why?: string;
  playing?: boolean;
  onWatch: () => Promise<void>;
}

function VideoRow({ video, why, playing, onWatch }: RowProps) {
  const watching = useSubmit(onWatch);
  return (
    <li className="grid gap-x-5 gap-y-3 rounded-panel border border-line bg-card p-3 sm:grid-cols-[13rem_1fr]">
      <div className="relative self-start overflow-hidden rounded-control bg-line">
        <img
          src={`https://i.ytimg.com/vi/${video.youtube_id}/mqdefault.jpg`}
          alt=""
          loading="lazy"
          className="aspect-video w-full object-cover"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5 max-sm:px-1 max-sm:pb-1 sm:pr-2">
        <h3 className="font-display text-xl leading-snug font-medium">{video.title}</h3>
        <p className="text-base text-muted">
          {video.channel}
          {video.subscriber_count !== null && ` · ${compactPlural(video.subscriber_count, "subscriber")}`}
        </p>
        <p className="text-base text-muted">
          {video.view_count !== null && (
            <span className="font-semibold text-ink">{compactPlural(video.view_count, "view")} · </span>
          )}
          {clock(video.seconds)} · {calendarDate(video.published_on)}
        </p>
        {why && (
          <p className="text-base">
            <strong className="font-semibold text-accent">Why this one:</strong> {why}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-x-5 pt-1">
          <Button
            busy={watching.busy}
            disabled={playing}
            onClick={() => void watching.run()}
            aria-label={`Watch ${video.title}`}
          >
            <Icon name="play" className="size-4.5 fill-current!" />
            {playing ? "Playing now" : "Watch now"}
          </Button>
          <a
            href={youtubeUrl(video)}
            target="_blank"
            rel="noreferrer"
            className="py-2 text-base text-accent underline underline-offset-4"
          >
            See it on YouTube
          </a>
        </div>
        {watching.error && <Notice tone="error">{watching.error.message}</Notice>}
      </div>
    </li>
  );
}

function Waiting() {
  return (
    <output className="grid gap-4">
      <span className="text-lg">Looking for good videos on YouTube. This takes a few seconds.</span>
      {[0, 1, 2].map((row) => (
        <span
          key={row}
          className="grid animate-pulse gap-5 rounded-panel border border-line bg-card p-3 sm:grid-cols-[13rem_1fr]"
        >
          <span className="aspect-video rounded-control bg-line" />
          <span className="grid content-start gap-3 pt-2">
            <span className="h-4 w-4/5 rounded-full bg-line" />
            <span className="h-3 w-2/5 rounded-full bg-line" />
          </span>
        </span>
      ))}
    </output>
  );
}

interface Props {
  study: Study;
  reload: () => void;
  onChosen: () => void;
}

/** Suggested videos in the order of the server, and a box to look for another or paste a link. */
export function VideoChoice({ study, reload, onChosen }: Props) {
  const id = study.lesson.id;
  const [text, setText] = useState("");
  const [found, setFound] = useState<Video[] | null>(null);

  const searching = useSubmit(async () => {
    if (text.trim()) setFound(await searchVideos(id, text.trim()));
  });
  const finding = useSubmit(async () => {
    await findVideos(id);
    reload();
  });

  const waiting = isWorking(study.jobs.videos) || finding.busy;
  const failed = study.jobs.videos?.status === "failed" ? study.jobs.videos.error : null;
  const rows = found
    ? found.map((video) => ({ video, why: "", is_chosen: false }))
    : study.videos;
  const error = searching.error ?? finding.error;

  return (
    <section aria-label="Videos">
      <form onSubmit={searching.onSubmit} className="mb-5 flex gap-3">
        <div className="relative min-w-0 flex-1">
          <Icon
            name="search"
            className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            aria-label="Search YouTube, or paste a video link"
            placeholder="Search YouTube, or paste a video link"
            maxLength={300}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="min-h-12 w-full rounded-control border border-control bg-card pr-3 pl-11"
          />
        </div>
        <Button type="submit" variant="secondary" busy={searching.busy}>
          Search
        </Button>
      </form>

      <div className="grid gap-4">
        {error && <Notice tone="error">{error.message}</Notice>}
        {found && (
          <div className="flex flex-wrap items-center justify-between gap-x-6">
            <h2 className="text-2xl">Found on YouTube</h2>
            <Button variant="text" onClick={() => setFound(null)}>
              Back to the suggestions
            </Button>
          </div>
        )}
        {!found && waiting && <Waiting />}
        {!found && !waiting && failed && <Notice tone="error">{failed}</Notice>}
        {rows.length === 0 && (found || study.jobs.videos?.status === "succeeded") && !waiting && (
          <p className="text-lg">
            {found
              ? "YouTube found nothing for that. Try other words."
              : "No video fitted this lesson. Search with your own words above."}
          </p>
        )}
        {!(waiting && !found) && (
          <ol className="grid gap-3.5">
            {rows.map(({ video, why, is_chosen }) => (
              <VideoRow
                key={video.youtube_id}
                video={video}
                why={why}
                playing={is_chosen}
                onWatch={async () => {
                  await chooseVideo(id, video.youtube_id);
                  onChosen();
                }}
              />
            ))}
          </ol>
        )}
        {!found && !waiting && (
          <div className="flex flex-wrap items-center gap-x-5 text-base text-muted">
            {rows.some(({ why }) => why) && (
              <p>
                First a video on the whole lesson, where there is one. Then the most viewed, and
                those of the biggest channels. AI judged what they teach from titles and
                descriptions. It has not watched them.
              </p>
            )}
            <Button variant="text" className="text-base" onClick={() => void finding.run()}>
              {rows.length ? "Look for others" : "Look for videos"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
