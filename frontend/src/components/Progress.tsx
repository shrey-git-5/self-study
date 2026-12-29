/** How much of something is done, from 0 to 1. The words next to it say the same. */
export function Progress({ share, className = "" }: { share: number; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-sage ${className}`} aria-hidden="true">
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-500"
        style={{ width: `${share * 100}%` }}
      />
    </div>
  );
}
