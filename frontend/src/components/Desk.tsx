import type { ReactNode } from "react";

/** A desk by a window at night. Whatever is passed in stands on the desk. */
export function Desk({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto aspect-[6/5] w-full max-w-[38rem]">
      <svg viewBox="0 0 600 500" className="absolute inset-0 size-full" aria-hidden="true">
        {/* Light from the lamp on the wall */}
        <path className="fill-lamplight" d="M178 132 262 92 520 500H96z" />

        {/* Window, with rooftops outside */}
        <path className="fill-white" d="M318 6h250v262H318z" />
        <path className="fill-accent" d="M330 18h226v238H330z" />
        <circle className="fill-paper" cx="506" cy="66" r="22" />
        <path className="fill-accent-strong" d="M330 178h52v-26h40v44h46v-62h50v36h38v86H330z" />
        <path className="fill-accent-strong" d="M340 152h28v22h-28zM344 172h4v10h-4zM360 172h4v10h-4zM480 108h26v20h-26zM484 126h4v10h-4zM498 126h4v10h-4z" />
        <path className="fill-wall" d="M392 166h9v12h-9zM480 150h9v12h-9zM498 150h9v12h-9zM530 186h9v12h-9zM344 194h9v12h-9z" />
        <path className="fill-white" d="M438 18h10v238h-10zM330 132h226v8H330z" />
        <path className="fill-paper" d="M306 262h274v14H306z" />
        <path className="fill-ink/15" d="M318 276h250v6H318z" />

        {/* Lamp */}
        <path className="fill-ink/15" d="M20 488h190v12H20z" />
        <path className="fill-teal" d="M34 482q0-18 24-18h62q24 0 24 18v18H34z" />
        <path className="fill-ink/20" d="M34 490h110v10H34z" />
        <path className="fill-none stroke-ink" strokeWidth="9" strokeLinecap="round" d="m88 466-44-190L176 98" />
        <circle className="fill-vermilion" cx="44" cy="276" r="12" />
        <circle className="fill-white" cx="240" cy="120" r="20" />
        <path className="fill-teal" d="M160 82q12-26 40-32 34-4 52 18l24 32-110 54q-22-34-6-72z" />
        <path className="fill-ink/20" d="M166 154q-14-22-12-44 6 18 22 32l92-48 8 6z" />

        {/* Pencils in a cup */}
        <path className="fill-vermilion" d="m546 436-10-74 6-13 9 11 9 74z" />
        <path className="fill-paper" d="m536 362 6-13 9 11z" />
        <path className="fill-teal" d="m562 436 6-92 7-13 7 13-4 92z" />
        <path className="fill-paper" d="m568 344 7-13 7 13z" />
        <path className="fill-white" d="M534 428h56l-5 72h-46z" />
        <path className="fill-ink/12" d="M572 428h18l-5 72h-15z" />
      </svg>
      <div className="absolute bottom-0 left-[27%] w-[60%]">{children}</div>
    </div>
  );
}
