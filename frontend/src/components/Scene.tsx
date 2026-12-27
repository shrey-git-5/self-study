import arch from "../art/scenes/arch.webp";
import desk from "../art/scenes/desk.webp";
import library from "../art/scenes/library.webp";
import path from "../art/scenes/path.webp";

/** Along the walk, each picture lies further on than the one before. */
const PICTURES = [
  { src: path, position: "object-[78%_50%]" },
  { src: arch, position: "object-[72%_50%]" },
  { src: library, position: "object-[52%_50%]" },
  { src: desk, position: "object-[42%_50%]" },
];

/**
 * A walk through the courtyard to the desk. Moving on grows the picture you are in, while the
 * next one appears over it. Halfway values stay in a picture and step closer.
 */
export function Scene({ at, className }: { at: number; className: string }) {
  return (
    <div
      className={`overflow-hidden bg-sky ${className}`}
      style={{ viewTransitionName: "scene" }}
      aria-hidden="true"
    >
      {PICTURES.map(({ src, position }, index) => (
        <img
          key={src}
          src={src}
          alt=""
          className={`absolute inset-0 size-full object-cover transition-[scale,opacity] duration-600 ease-out ${position}`}
          style={{
            opacity: at >= index ? 1 : 0,
            scale: 1 + Math.min(Math.max(at - index, 0), 1) * 0.6,
          }}
        />
      ))}
    </div>
  );
}
