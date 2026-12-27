import type { ModuleSummary } from "../api/learning";
import { cloth } from "../learning/books";

// Real stacks are never flush. Widths and offsets repeat, so a path always looks the same.
const LIES = ["w-full", "w-[93%] ml-[4%]", "w-[96%]", "w-[88%] ml-[7%]", "w-[94%] ml-[2%]"];

interface Props {
  modules: ModuleSummary[];
  /** Height in pixels to share out by study time. Many short modules can exceed it. */
  height: number;
  /** Small stacks have no lettering and are hidden from assistive technology. */
  labelled?: boolean;
  /** Makes each book a link to its module on this page. */
  linked?: boolean;
}

/** A path as a pile of books: the first module at the bottom, thicker for more time. */
export function BookStack({ modules, height, labelled = false, linked = false }: Props) {
  const total = modules.reduce((sum, { minutes }) => sum + minutes, 0) || 1;
  const thinnest = labelled ? 28 : 8;
  const thickest = height / 3.5;

  return (
    <ol className="flex flex-col-reverse" aria-hidden={labelled ? undefined : true}>
      {modules.map(({ id, title, minutes }, index) => {
        const { cover, rule } = cloth(index);
        const face = `flex h-full items-center rounded-[3px] shadow-[inset_0_-4px_0_rgb(38_18_31/0.16)] ${cover}`;
        const lettering = (
          <>
            <span className={`h-full w-[4%] shrink-0 border-r-2 ${rule}`} />
            {labelled && (
              <span className="min-w-0 flex-1 truncate px-3 font-display text-lg leading-none font-bold">
                {title}
              </span>
            )}
            <span className={`ml-auto h-full w-[5%] shrink-0 border-l-2 ${rule}`} />
          </>
        );
        return (
          <li
            key={id}
            className={LIES[index % LIES.length]}
            style={{ height: Math.min(thickest, Math.max(thinnest, (height * minutes) / total)) }}
          >
            {linked ? (
              <a href={`#module-${id}`} title={title} className={`${face} hover:brightness-110`}>
                {lettering}
              </a>
            ) : (
              <div className={face}>{lettering}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
