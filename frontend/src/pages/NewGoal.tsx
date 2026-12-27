import { useState } from "react";
import { useNavigate } from "react-router";

import { getUsage, type Usage } from "../api/account";
import { ApiError } from "../api/client";
import {
  createGoal,
  generatePath,
  getDefaults,
  LANGUAGES,
  LEVELS,
  type NewGoal as Goal,
  type Preferences,
  STYLES,
  today,
} from "../api/learning";
import { useLoaded } from "../auth/useLoaded";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { Field, Select, TextArea } from "../components/Field";
import { Notice } from "../components/Notice";
import { Page } from "../components/Page";

const FIELDS = ["statement", "level", "outcome", "daily_minutes", "language", "style", "target_date"];

function GoalForm({ defaults }: { defaults: Preferences }) {
  const navigate = useNavigate();
  const [statement, setStatement] = useState("");
  const [level, setLevel] = useState<Goal["level"] | "">("");
  const [outcome, setOutcome] = useState("");
  const [minutes, setMinutes] = useState(String(defaults.daily_minutes));
  const [language, setLanguage] = useState(defaults.language);
  const [style, setStyle] = useState(defaults.style);
  const [targetDate, setTargetDate] = useState("");

  const { busy, error, onSubmit } = useSubmit(async () => {
    if (!level) return;
    const goal = await createGoal({
      statement,
      level,
      outcome,
      daily_minutes: Number(minutes),
      language,
      style,
      target_date: targetDate || null,
    });
    // The goal is saved by now. Its own page can start the generation again.
    let problem: string | undefined;
    try {
      await generatePath(goal.id);
    } catch (caught) {
      if (!(caught instanceof ApiError)) throw caught;
      problem = caught.message;
    }
    await navigate(`/goals/${goal.id}`, { state: { problem } });
  });
  const isFieldError = FIELDS.some((field) => error?.forField(field));

  return (
    <form onSubmit={onSubmit} className="grid max-w-2xl gap-7">
      {error && !isFieldError && <Notice tone="error">{error.message}</Notice>}
      <TextArea
        label="What do you want to learn?"
        hint="For example: prepare for a SQL interview, or edit videos in After Effects."
        required
        minLength={3}
        maxLength={500}
        value={statement}
        error={error?.forField("statement")}
        onChange={(event) => setStatement(event.target.value)}
      />
      <Field
        label="What should you be able to do at the end? (optional)"
        type="text"
        maxLength={300}
        value={outcome}
        error={error?.forField("outcome")}
        onChange={(event) => setOutcome(event.target.value)}
      />
      <div className="grid gap-6 sm:grid-cols-2">
        <Select
          label="Your level now"
          options={LEVELS}
          value={level}
          placeholder="Choose one"
          error={error?.forField("level")}
          onSelect={setLevel}
        />
        <Select
          label="How you like to learn"
          options={STYLES}
          value={style}
          error={error?.forField("style")}
          onSelect={setStyle}
        />
        <Field
          label="Minutes a day"
          type="number"
          inputMode="numeric"
          required
          min={10}
          max={720}
          value={minutes}
          error={error?.forField("daily_minutes")}
          onChange={(event) => setMinutes(event.target.value)}
        />
        <Select
          label="Language"
          options={LANGUAGES}
          value={language}
          error={error?.forField("language")}
          onSelect={setLanguage}
        />
        <Field
          label="Finish by (optional)"
          type="date"
          min={today()}
          value={targetDate}
          error={error?.forField("target_date")}
          onChange={(event) => setTargetDate(event.target.value)}
        />
      </div>
      <div>
        <Button type="submit" busy={busy}>
          Create my path
        </Button>
      </div>
    </form>
  );
}

export function NewGoal() {
  const { data: defaults, error } = useLoaded<Preferences>(getDefaults);
  const { data: usage } = useLoaded<Usage>(getUsage);
  return (
    <Page
      title="New goal"
      intro={
        <p>Your answers go to an AI service to plan the path. Your name and email address do not.</p>
      }
    >
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_18rem]">
        <div className="grid content-start gap-6">
          {error && <Notice tone="error">{error}</Notice>}
          {usage && !usage.configured && (
            <Notice tone="error">
              Paths cannot be generated on this server yet. It needs a Gemini API key.
            </Notice>
          )}
          {defaults ? (
            <GoalForm defaults={defaults} />
          ) : (
            !error && <p className="text-muted">Loading</p>
          )}
        </div>
        <aside className="grid content-start gap-3">
          <h2 className="text-2xl leading-tight">Goals that plan well</h2>
          <p>
            Name something you could show someone at the end. "Build a budget sheet that updates
            itself" plans better than "learn Excel".
          </p>
          <p>One goal at a time. A wide subject becomes a long path with shallow lessons.</p>
        </aside>
      </div>
    </Page>
  );
}
