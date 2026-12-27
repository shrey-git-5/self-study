import { type FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router";

import { getUsage, type Usage } from "../api/account";
import { ApiError } from "../api/client";
import {
  createGoal,
  generatePath,
  getDefaults,
  getProfile,
  type LearnerProfile,
  type Preferences,
  updateProfile,
} from "../api/learning";
import { useLoaded } from "../auth/useLoaded";
import { useSubmit } from "../auth/useSubmit";
import { Button } from "../components/Button";
import { ButtonLink } from "../components/ButtonLink";
import { FullPageMessage } from "../components/FullPageMessage";
import { Notice } from "../components/Notice";
import { type Area, type Topic, toTopic } from "../learning/subjects";
import { type Pace, PaceQuestion } from "./PaceQuestion";
import { PurposeQuestion } from "./PurposeQuestion";
import { QuestionPage } from "./QuestionPage";
import { StageQuestion } from "./StageQuestion";
import { addTopic, TopicQuestion } from "./TopicQuestion";

type Answers = Pick<LearnerProfile, "stage" | "background" | "topics" | "purpose" | "details">;
type Question = "stage" | "topic" | "purpose" | "pace";

const ONBOARDING: Question[] = ["stage", "topic", "purpose", "pace"];
const NEW_PATH: Question[] = ["topic", "purpose", "pace"];

const TITLES: Record<Question, string> = {
  stage: "Where are you in your learning journey?",
  topic: "What do you want to study?",
  purpose: "What would you like to achieve?",
  pace: "Learn at your own pace.",
};

function isAnswered(question: Question, { stage, background, topics, purpose, details }: Answers) {
  if (question === "stage") return stage === "other" ? Boolean(background.trim()) : Boolean(stage);
  if (question === "topic") return topics.length > 0;
  if (question === "purpose") return purpose === "other" ? Boolean(details.trim()) : Boolean(purpose);
  return false;
}

interface Props {
  /** The first-time questions are saved after each step. A later path is not. */
  onboarding: boolean;
  start: Answers;
  step: number;
  defaults: Preferences;
}

function Questions({ onboarding, start, step, defaults }: Props) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: usage } = useLoaded<Usage>(getUsage);
  const [answers, setAnswers] = useState(start);
  const [pace, setPace] = useState<Pace>({ ...defaults, level: "", target_date: "" });
  const [text, setText] = useState("");
  const [area, setArea] = useState<Area | null>(null);
  const [missingTopic, setMissingTopic] = useState(false);

  const questions = onboarding ? ONBOARDING : NEW_PATH;
  // A step in the address cannot jump over an unanswered question.
  const reachable = questions.findIndex((question) => !isAnswered(question, answers));
  const index = Math.min(Math.max((Number(params.get("step")) || step) - 1, 0), reachable);
  const question = questions[index] ?? "pace";
  const topic = answers.topics[0]?.name ?? "";

  const change = (changes: Partial<Answers>) => setAnswers({ ...answers, ...changes });
  const goTo = (next: number) => setParams({ step: String(next + 1) }, { viewTransition: true });

  const moving = useSubmit(async () => {
    let next = answers;
    if (question === "topic") {
      // Words left in the box count as an answer.
      const topics = text.trim()
        ? addTopic(answers.topics, toTopic(text, area ?? "other"), !onboarding)
        : answers.topics;
      setMissingTopic(topics.length === 0);
      if (topics.length === 0) return;
      next = { ...answers, topics };
      setAnswers(next);
      setText("");
    }
    if (question !== "pace") {
      if (onboarding) await updateProfile({ ...next, step: index + 2 });
      goTo(index + 1);
      return;
    }
    const [planned] = answers.topics;
    if (!planned || !answers.purpose || !pace.level) return;
    const goal = await createGoal({
      ...pace,
      level: pace.level,
      target_date: pace.target_date || null,
      statement: planned.name,
      area: planned.area,
      purpose: answers.purpose,
      details: answers.details,
    });
    // The goal is saved by now. Its own page can start the generation again.
    let problem: string | undefined;
    try {
      await generatePath(goal.id);
    } catch (caught) {
      if (!(caught instanceof ApiError)) throw caught;
      problem = caught.message;
    }
    await navigate(`/goals/${goal.id}`, { state: { problem }, replace: true });
  });
  const skipping = useSubmit(async () => {
    await updateProfile({ ...answers, step: index + 1, status: "skipped" });
    await navigate("/learning");
  });

  const error = moving.error ?? skipping.error;
  const fieldError = (field: string) => error?.forField(field);
  const shownByField = { stage: "background", topic: "topics", purpose: "details", pace: "target_date" };

  return (
    <QuestionPage
      title={TITLES[question]}
      intro={question === "stage" ? "Choose what best describes you today." : question === "purpose" ? `For ${topic}.` : undefined}
      number={index + 1}
      total={questions.length}
      exit={
        onboarding ? (
          <Button variant="text" busy={skipping.busy} onClick={() => void skipping.run()}>
            Skip for now
          </Button>
        ) : (
          <ButtonLink variant="text" to="/learning">
            Cancel
          </ButtonLink>
        )
      }
      submitLabel={question === "pace" ? "Create my learning path" : "Continue"}
      busy={moving.busy}
      onBack={index > 0 ? () => goTo(index - 1) : undefined}
      onSubmit={(event: FormEvent) => moving.onSubmit(event)}
    >
      {error && !fieldError(shownByField[question]) && <Notice tone="error">{error.message}</Notice>}
      {question === "stage" && (
        <StageQuestion {...answers} error={fieldError("background")} onChange={change} />
      )}
      {question === "topic" && (
        <TopicQuestion
          topics={answers.topics}
          single={!onboarding}
          text={text}
          onText={(value) => {
            setText(value);
            setMissingTopic(false);
          }}
          area={area}
          onArea={setArea}
          error={missingTopic ? "Add at least one topic, or type your own." : fieldError("topics")}
          onChange={(topics) => {
            setMissingTopic(false);
            change({ topics });
          }}
        />
      )}
      {question === "purpose" && (
        <PurposeQuestion {...answers} error={fieldError("details")} onChange={change} />
      )}
      {question === "pace" && (
        <>
          <PaceQuestion
            topic={topic}
            pace={pace}
            onChange={setPace}
            dateError={fieldError("target_date")}
          />
          {usage && !usage.configured && (
            <Notice tone="info">
              This server has no Gemini API key yet, so it cannot make the path. Continuing saves
              your goal, and you can create its path once there is a key.
            </Notice>
          )}
          <p className="text-muted">
            Your answers go to Google's Gemini to plan the path. Your name and email address do not.
          </p>
        </>
      )}
    </QuestionPage>
  );
}

interface Loaded {
  profile: LearnerProfile;
  defaults: Preferences;
}

async function load(): Promise<Loaded> {
  const [profile, defaults] = await Promise.all([getProfile(), getDefaults()]);
  return { profile, defaults };
}

/** The questions a new learner is asked once. They can be left and picked up again. */
export function Onboarding() {
  const { data, error } = useLoaded<Loaded>(load);
  if (!data) return <FullPageMessage title={error ?? "Loading"} />;
  const { status, step, ...answers } = data.profile;
  if (status === "finished") return <Navigate to="/learning" replace />;
  return <Questions onboarding start={answers} step={step} defaults={data.defaults} />;
}

/** The same questions for every later path, without the one about the learner. */
export function NewPath() {
  const { data, error } = useLoaded<Loaded>(load);
  const chosen: Topic | undefined = useLocation().state?.topic;
  // Kept from the first render, because moving between steps replaces the state.
  const [topic] = useState(chosen);
  if (!data) return <FullPageMessage title={error ?? "Loading"} />;
  return (
    <Questions
      onboarding={false}
      start={{ stage: "", background: "", topics: topic ? [topic] : [], purpose: "", details: "" }}
      step={topic ? 2 : 1}
      defaults={data.defaults}
    />
  );
}
