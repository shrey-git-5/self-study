import { Icon } from "../components/Icon";
import { clock } from "../learning/format";

interface Props {
  seconds: number;
  /** Missing when the time belongs to a video that is not playing. */
  onSeek?: (seconds: number) => void;
}

/** A moment of the video. Clicking it plays the video from there. */
export function TimeLink({ seconds, onSeek }: Props) {
  if (!onSeek) return <span className="text-base text-muted tabular-nums">{clock(seconds)}</span>;
  return (
    <button
      type="button"
      onClick={() => onSeek(seconds)}
      aria-label={`Play from ${clock(seconds)}`}
      className="inline-flex items-center gap-1 rounded-md bg-sage px-1.5 py-0.5 align-middle text-base font-medium text-accent-strong tabular-nums hover:bg-accent hover:text-white"
    >
      <Icon name="play" className="size-3 fill-current!" />
      {clock(seconds)}
    </button>
  );
}
