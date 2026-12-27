import type { CSSProperties } from "react";

import courtyard from "../art/courtyard.webp";
import courtyardSmall from "../art/courtyard-small.webp";
import ivyLeft from "../art/ivy-left.webp";
import ivyRight from "../art/ivy-right.webp";
import water from "../art/water.webp";

interface Props {
  /** Which part stays in view when the frame is narrower than the picture: 0 left, 1 right. */
  focus?: number;
  /** Carries the picture across to the next page. Only one on each page may do this. */
  shared?: boolean;
  className?: string;
}

/**
 * The brand picture, filling its frame. The ivy and the water are separate layers, placed
 * by their position in the original, 1672 by 941 pixels.
 */
export function Courtyard({ focus = 1, shared = false, className = "absolute inset-0" }: Props) {
  return (
    <div
      className={`@container-size overflow-hidden bg-sky ${className}`}
      style={shared ? { viewTransitionName: "courtyard" } : undefined}
      aria-hidden="true"
    >
      <div
        className="absolute bottom-0 aspect-[1672/941] w-(--width)"
        style={
          {
            "--width": "max(100cqw, 177.7cqh)",
            left: `calc((100cqw - var(--width)) * ${focus})`,
          } as CSSProperties
        }
      >
        <div className="size-full origin-[70%_80%] animate-drift">
          <img
            src={courtyard}
            srcSet={`${courtyardSmall} 1000w, ${courtyard} 1672w`}
            sizes="max(100vw, 60rem)"
            alt=""
            className="size-full"
          />
          <img
            src={water}
            alt=""
            className="absolute top-[88.2%] left-[67%] w-[28.7%] animate-ripple"
          />
          <img
            src={ivyLeft}
            alt=""
            className="absolute top-0 left-[47.61%] w-[24.34%] origin-[60%_0%] animate-sway"
          />
          <img
            src={ivyRight}
            alt=""
            className="absolute top-0 left-[78.11%] w-[21.89%] origin-[70%_0%] animate-sway [animation-delay:-4s] [animation-duration:9s]"
          />
        </div>
      </div>
    </div>
  );
}
