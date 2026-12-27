import { type ComponentProps, useId, useRef } from "react";

import { useSubmit } from "../auth/useSubmit";
import { Button } from "./Button";
import { Notice } from "./Notice";

interface Props extends Omit<ComponentProps<typeof Button>, "onClick" | "busy"> {
  /** What will be lost, in a sentence. */
  question: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

/** A button for something that cannot be undone. It asks first. */
export function ConfirmButton({ question, confirmLabel, onConfirm, ...button }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const questionId = useId();
  const confirming = useSubmit(async () => {
    await onConfirm();
    dialog.current?.close();
  });

  return (
    <>
      <Button {...button} onClick={() => dialog.current?.showModal()} />
      <dialog
        ref={dialog}
        aria-labelledby={questionId}
        className="m-auto max-w-sm rounded-panel border border-line bg-card p-6 text-ink backdrop:bg-ink/40"
      >
        <div className="grid gap-5">
          <p id={questionId}>{question}</p>
          {confirming.error && <Notice tone="error">{confirming.error.message}</Notice>}
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Button variant="danger" busy={confirming.busy} onClick={() => void confirming.run()}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
