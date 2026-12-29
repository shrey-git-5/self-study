import { useEffect, useRef } from "react";

import poster from "../art/film/poster.webp";
import mp4 from "../art/film/self-study.mp4";
import webm from "../art/film/self-study.webm";

/** The silent product film. It plays while it is in view, unless the visitor prefers less motion. */
export function Film() {
  const film = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = film.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stoppedByVisitor = false;
    let inView = false;
    const onPause = () => {
      // Leaving the view and reaching the end also pause it.
      stoppedByVisitor = inView && !video.ended;
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        // A browser may refuse to start it. The controls are there for that.
        if (!inView) video.pause();
        else if (!stoppedByVisitor && !video.ended) video.play().catch(() => undefined);
      },
      { threshold: 0.5 },
    );
    video.addEventListener("pause", onPause);
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.removeEventListener("pause", onPause);
    };
  }, []);

  return (
    <video
      ref={film}
      poster={poster}
      muted
      playsInline
      controls
      preload="none"
      aria-label="A short film about Self Study, without sound"
      className="aspect-video w-full rounded-panel border border-line bg-sky shadow-[0_24px_70px_rgb(37_54_43/0.18)]"
    >
      <source src={webm} type="video/webm" />
      <source src={mp4} type="video/mp4" />
    </video>
  );
}
