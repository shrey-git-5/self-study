import { type RefObject, useEffect, useImperativeHandle, useRef, useState } from "react";

import type { Video } from "../api/study";

/** The parts of YouTube's IFrame API that are used here. */
interface YouTubePlayer {
  getCurrentTime: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  playVideo: () => void;
}
interface YouTubeApi {
  Player: new (
    frame: HTMLIFrameElement,
    options: {
      events: {
        onReady: () => void;
        onStateChange: (event: { data: number }) => void;
      };
    },
  ) => YouTubePlayer;
}
declare global {
  interface Window {
    YT?: Partial<YouTubeApi>;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const PLAYING = 1;
const SAVE_EVERY_MS = 10_000;

let loading: Promise<YouTubeApi> | undefined;

/** Loads YouTube's script once, and only on a page with a video. */
function loadApi(): Promise<YouTubeApi> {
  loading ??= new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT as YouTubeApi);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.append(script);
  });
  return loading;
}

export interface PlayerControls {
  /** Seconds into the video, or null while that is not known. */
  time: () => number | null;
  seek: (seconds: number) => void;
}

interface Props {
  video: Video;
  start: number;
  controlsRef: RefObject<PlayerControls | null>;
  /** Called with the place in the video now and then, and when it stops. */
  onPlace: (seconds: number) => void;
}

/**
 * YouTube's own player. If its script is blocked the video still plays, but the place is not
 * saved, and going to a time loads the video again from there.
 */
export function Player({ video, start, controlsRef, onPlace }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const player = useRef<YouTubePlayer>(null);
  const save = useRef(onPlace);
  const [from, setFrom] = useState({ seconds: start, autoplay: false });

  useEffect(() => {
    save.current = onPlace;
  }, [onPlace]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let current = true;
    const place = () => {
      if (player.current) save.current(Math.floor(player.current.getCurrentTime()));
    };
    void loadApi().then(({ Player: YouTube }) => {
      if (!current || !frame.current) return;
      const attached = new YouTube(frame.current, {
        events: {
          onReady: () => {
            // Until now its other methods do not exist.
            player.current = attached;
          },
          onStateChange: ({ data }) => {
            clearInterval(timer);
            if (data === PLAYING) timer = setInterval(place, SAVE_EVERY_MS);
            else place();
          },
        },
      });
    });
    return () => {
      current = false;
      clearInterval(timer);
      player.current = null;
    };
  }, []);

  useImperativeHandle(controlsRef, () => ({
    time: () => (player.current ? Math.floor(player.current.getCurrentTime()) : null),
    seek: (seconds) => {
      if (player.current) {
        player.current.seekTo(seconds, true);
        player.current.playVideo();
      } else {
        setFrom({ seconds, autoplay: true });
      }
    },
  }));

  const query = new URLSearchParams({
    enablejsapi: "1",
    origin: window.location.origin,
    playsinline: "1",
    rel: "0",
    start: String(from.seconds),
    autoplay: from.autoplay ? "1" : "0",
  });
  return (
    <iframe
      key={`${from.seconds}-${from.autoplay}`}
      ref={frame}
      title={video.title}
      src={`https://www.youtube-nocookie.com/embed/${video.youtube_id}?${query}`}
      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      allowFullScreen
      // The video is on another site, so it cannot use these to leave the sandbox.
      // oxlint-disable-next-line react/iframe-missing-sandbox
      sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
      // YouTube refuses to play without knowing which site shows the video.
      referrerPolicy="strict-origin-when-cross-origin"
      className="aspect-video w-full rounded-panel bg-ink"
    />
  );
}
