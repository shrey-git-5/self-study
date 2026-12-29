/** One set of outline icons, drawn on a 24 by 24 grid. */
const PATHS = {
  arrow: "M4 12h16m-6-6 6 6-6 6",
  back: "M20 12H4m6-6-6 6 6 6",
  bolt: "M13 3 5 13.5h6L10 21l9-11.5h-6.5z",
  bag: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  book: "M12 7c-2-1.6-5-2-9-2v13c4 0 7 .4 9 2 2-1.6 5-2 9-2V5c-4 0-7 .4-9 2zm0 0v13",
  info: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v5.5M12 7.6h.01",
  chat: "M4 4h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm16 5a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v3l-4-3h-3a2 2 0 0 1-2-1.8",
  clock: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5.5l3.5 2",
  check: "m5 12.5 4.5 4.5L19 7.5",
  coins: "M9 5c3.3 0 6 1 6 2.3S12.3 9.6 9 9.6 3 8.6 3 7.3 5.7 5 9 5zM3 7.3v8.4C3 17 5.7 18 9 18m-6-6.5c0 1.3 2.7 2.3 6 2.3m6-6.5v2.2m0 .5c3.3 0 6 1 6 2.3s-2.7 2.3-6 2.3-6-1-6-2.3S11.7 10 15 10zm-6 2.3v5.4C9 19 11.7 20 15 20s6-1 6-2.3v-5.4",
  column: "M4 4h16v3H4zM6 7v2m12-2v2M8 9v9m4-9v9m4-9v9M5 21h14M6 18h12",
  compass: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm3.8 5.2-2.3 5.3-5.3 2.3 2.3-5.3z",
  flask: "M9 3h6m-5 0v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7.5 14h9",
  gear: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm-1.5-6h3l.6 2.6 1.9.8 2.3-1.4 2.1 2.1L19 9.4l.8 1.9 2.2.6v3l-2.6.6-.8 1.9 1.4 2.3-2.1 2.1-2.3-1.4-1.9.8-.6 2.3h-3l-.6-2.6-1.9-.8-2.3 1.4-2.1-2.1L5 16.6l-.8-1.9L2 14.1v-3l2.6-.6.8-1.9L4 6.3l2.1-2.1L8.4 5.6l1.9-.8z",
  home: "M4 11 12 4l8 7v9h-5.5v-5.5h-5V20H4z",
  layers: "m12 3 9 5-9 5-9-5zm-9 9.5 9 5 9-5M3 17l9 5 9-5",
  page: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7m-7 4h7",
  play: "M7 4.5v15l12-7.5z",
  plus: "M12 5v14M5 12h14",
  ribbon: "M12 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM8.5 14 7 21l5-2.5L17 21l-1.5-7",
  search: "M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm5 12 5 5",
  send: "M21 3 10 14M21 3l-7 18-4-7-7-4z",
  test: "M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zm1.5 8.5 2.5 2.5 4.5-5.5",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-6" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 fill-none stroke-current stroke-[1.6] ${className}`}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
