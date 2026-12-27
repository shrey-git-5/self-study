interface Props {
  name: string;
  busy?: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (step: -1 | 1) => void;
}

const BUTTON =
  "grid size-11 place-items-center rounded-control text-accent hover:bg-surface disabled:cursor-not-allowed disabled:opacity-30";

function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-4 fill-none stroke-current stroke-2"
      aria-hidden="true"
    >
      <path d={down ? "M8 2v12M3 9l5 5 5-5" : "M8 14V2M3 7l5-5 5 5"} />
    </svg>
  );
}

export function MoveButtons({ name, busy = false, canMoveUp, canMoveDown, onMove }: Props) {
  return (
    <div className="flex">
      <button
        type="button"
        disabled={busy || !canMoveUp}
        aria-label={`Move ${name} up`}
        onClick={() => onMove(-1)}
        className={BUTTON}
      >
        <Arrow />
      </button>
      <button
        type="button"
        disabled={busy || !canMoveDown}
        aria-label={`Move ${name} down`}
        onClick={() => onMove(1)}
        className={BUTTON}
      >
        <Arrow down />
      </button>
    </div>
  );
}
