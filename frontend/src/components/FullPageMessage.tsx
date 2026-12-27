import { Button } from "./Button";

interface Props {
  title: string;
  detail?: string;
  action?: { label: string; onSelect: () => void };
}

export function FullPageMessage({ title, detail, action }: Props) {
  return (
    <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center" aria-live="polite">
      <h1 className="text-lg font-medium">{title}</h1>
      {detail && <p className="text-muted">{detail}</p>}
      {action && (
        <Button variant="secondary" onClick={action.onSelect}>
          {action.label}
        </Button>
      )}
    </main>
  );
}
