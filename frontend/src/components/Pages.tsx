import type { Page } from "../api/auth";
import { Button } from "./Button";

/** The way to newer and older rows of a long list. Nothing when it fits on one page. */
export function Pages({ of, page, onPage }: { of: Page<unknown> | null; page: number; onPage: (page: number) => void }) {
  if (!of?.next && !of?.previous) return null;
  return (
    <div className="mt-12 flex gap-3">
      <Button variant="secondary" disabled={!of.previous} onClick={() => onPage(page - 1)}>
        Newer
      </Button>
      <Button variant="secondary" disabled={!of.next} onClick={() => onPage(page + 1)}>
        Older
      </Button>
    </div>
  );
}
