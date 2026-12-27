import { type ReactNode, useState } from "react";

import { ApiError } from "../api/client";
import {
  addLesson,
  addModule,
  deleteLesson,
  deleteModule,
  type Lesson,
  LESSON_KINDS,
  type Module,
  orderPath,
  type Path,
  updateLesson,
  updateModule,
} from "../api/learning";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ConfirmButton } from "../components/ConfirmButton";
import { Field, Select, TextArea } from "../components/Field";
import { Notice } from "../components/Notice";
import { duration } from "./format";
import { moveLesson, moveModule } from "./order";

interface FormProps {
  onDone: () => void;
  onSaved: () => Promise<void>;
}

function EditForm({
  submit,
  onDone,
  children,
}: {
  submit: ReturnType<typeof useSubmit>;
  onDone: () => void;
  children: ReactNode;
}) {
  return (
    <form onSubmit={submit.onSubmit} className="my-3 grid max-w-xl gap-4 bg-surface p-4">
      {submit.error && !submit.error.errors[0]?.param && (
        <Notice tone="error">{submit.error.message}</Notice>
      )}
      {children}
      <div className="flex gap-3">
        <Button type="submit" busy={submit.busy}>
          Save
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ModuleForm({ pathId, module, onDone, onSaved }: FormProps & { pathId: number; module?: Module }) {
  const [title, setTitle] = useState(module?.title ?? "");
  const [summary, setSummary] = useState(module?.summary ?? "");
  const submit = useSubmit(async () => {
    const fields = { title, summary };
    await (module ? updateModule(module.id, fields) : addModule(pathId, fields));
    await onSaved();
    onDone();
  });
  return (
    <EditForm submit={submit} onDone={onDone}>
      <Field
        label="Module title"
        type="text"
        required
        maxLength={150}
        value={title}
        error={submit.error?.forField("title")}
        onChange={(event) => setTitle(event.target.value)}
      />
      <TextArea
        label="What it covers (optional)"
        value={summary}
        error={submit.error?.forField("summary")}
        onChange={(event) => setSummary(event.target.value)}
      />
    </EditForm>
  );
}

function LessonForm({ moduleId, lesson, onDone, onSaved }: FormProps & { moduleId: number; lesson?: Lesson }) {
  const [title, setTitle] = useState(lesson?.title ?? "");
  const [kind, setKind] = useState<Lesson["kind"]>(lesson?.kind ?? "lesson");
  const [description, setDescription] = useState(lesson?.description ?? "");
  const [minutes, setMinutes] = useState(String(lesson?.estimated_minutes ?? 30));
  const submit = useSubmit(async () => {
    const fields = { title, kind, description, estimated_minutes: Number(minutes) };
    await (lesson ? updateLesson(lesson.id, fields) : addLesson(moduleId, fields));
    await onSaved();
    onDone();
  });
  return (
    <EditForm submit={submit} onDone={onDone}>
      <Field
        label="Lesson title"
        type="text"
        required
        maxLength={150}
        value={title}
        error={submit.error?.forField("title")}
        onChange={(event) => setTitle(event.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Type" options={LESSON_KINDS} value={kind} onSelect={setKind} />
        <Field
          label="Minutes"
          type="number"
          inputMode="numeric"
          required
          min={5}
          max={600}
          value={minutes}
          error={submit.error?.forField("estimated_minutes")}
          onChange={(event) => setMinutes(event.target.value)}
        />
      </div>
      <TextArea
        label="Description (optional)"
        value={description}
        error={submit.error?.forField("description")}
        onChange={(event) => setDescription(event.target.value)}
      />
    </EditForm>
  );
}

interface MoveProps {
  name: string;
  busy: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (step: -1 | 1) => void;
}

function MoveButtons({ name, busy, canMoveUp, canMoveDown, onMove }: MoveProps) {
  return (
    <>
      <Button
        variant="text"
        disabled={busy || !canMoveUp}
        aria-label={`Move ${name} up`}
        onClick={() => onMove(-1)}
      >
        Up
      </Button>
      <Button
        variant="text"
        disabled={busy || !canMoveDown}
        aria-label={`Move ${name} down`}
        onClick={() => onMove(1)}
      >
        Down
      </Button>
    </>
  );
}

interface Props {
  path: Path;
  /** Fetches the path again after a change. */
  onSaved: () => Promise<void>;
}

export function PathEditor({ path, onSaved }: Props) {
  // Which form is open: "module-1", "lesson-2", "new-module" or "new-lesson-1".
  const [open, setOpen] = useState<string | null>(null);
  const [order, setOrder] = useState<Module[] | null>(null);
  const modules = order ?? path.modules;
  const close = () => setOpen(null);

  const [orderError, setOrderError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  async function apply(next: Module[]) {
    setOrder(next);
    setSaving(true);
    setOrderError(null);
    try {
      await orderPath(path.id, next);
      await onSaved();
    } catch (caught) {
      if (!(caught instanceof ApiError)) throw caught;
      setOrderError(caught.message);
    } finally {
      setOrder(null);
      setSaving(false);
    }
  }

  return (
    <div>
      {orderError && <Notice tone="error">{orderError}</Notice>}
      <ol>
        {modules.map((module, index) => (
          <li key={module.id} className="border-t border-line py-6">
            {open === `module-${module.id}` ? (
              <ModuleForm pathId={path.id} module={module} onDone={close} onSaved={onSaved} />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h3 className="text-lg font-semibold">
                  {index + 1}. {module.title}
                </h3>
                <div className="flex gap-4 text-sm">
                  <MoveButtons
                    name={module.title}
                    busy={saving}
                    canMoveUp={index > 0}
                    canMoveDown={index < modules.length - 1}
                    onMove={(step) => void apply(moveModule(modules, index, step))}
                  />
                  <Button
                    variant="text"
                    aria-label={`Edit ${module.title}`}
                    onClick={() => setOpen(`module-${module.id}`)}
                  >
                    Edit
                  </Button>
                  <ConfirmButton
                    variant="text"
                    aria-label={`Remove ${module.title}`}
                    question={`Remove "${module.title}" and its lessons?`}
                    confirmLabel="Remove"
                    onConfirm={async () => {
                      await deleteModule(module.id);
                      await onSaved();
                    }}
                  >
                    Remove
                  </ConfirmButton>
                </div>
              </div>
            )}
            <ol className="mt-2">
              {module.lessons.map((lesson, lessonIndex) => (
                <li key={lesson.id}>
                  {open === `lesson-${lesson.id}` ? (
                    <LessonForm
                      moduleId={module.id}
                      lesson={lesson}
                      onDone={close}
                      onSaved={onSaved}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-x-4">
                      <p>
                        {lesson.title}{" "}
                        <span className="text-sm text-muted">
                          {duration(lesson.estimated_minutes)}
                        </span>
                      </p>
                      <div className="flex gap-4 text-sm">
                        <MoveButtons
                          name={lesson.title}
                          busy={saving}
                          canMoveUp={index > 0 || lessonIndex > 0}
                          canMoveDown={
                            index < modules.length - 1 || lessonIndex < module.lessons.length - 1
                          }
                          onMove={(step) =>
                            void apply(moveLesson(modules, index, lessonIndex, step))
                          }
                        />
                        <Button
                          variant="text"
                          aria-label={`Edit ${lesson.title}`}
                          onClick={() => setOpen(`lesson-${lesson.id}`)}
                        >
                          Edit
                        </Button>
                        <ConfirmButton
                          variant="text"
                          aria-label={`Remove ${lesson.title}`}
                          question={`Remove "${lesson.title}"?`}
                          confirmLabel="Remove"
                          onConfirm={async () => {
                            await deleteLesson(lesson.id);
                            await onSaved();
                          }}
                        >
                          Remove
                        </ConfirmButton>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {open === `new-lesson-${module.id}` ? (
              <LessonForm moduleId={module.id} onDone={close} onSaved={onSaved} />
            ) : (
              <Button
                variant="text"
                className="text-sm"
                aria-label={`Add a lesson to ${module.title}`}
                onClick={() => setOpen(`new-lesson-${module.id}`)}
              >
                Add a lesson
              </Button>
            )}
          </li>
        ))}
      </ol>
      <div className="border-t border-line py-6">
        {open === "new-module" ? (
          <ModuleForm pathId={path.id} onDone={close} onSaved={onSaved} />
        ) : (
          <Button variant="secondary" onClick={() => setOpen("new-module")}>
            Add a module
          </Button>
        )}
      </div>
    </div>
  );
}
