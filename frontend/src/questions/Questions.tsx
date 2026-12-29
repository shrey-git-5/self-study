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
import { type Area, AREAS, areaOf } from "../learning/areas";
import { forget, recall } from "../learning/wanted";
import { AreaQuestion } from "./AreaQuestion";
import { type Pace, PaceQuestion } from "./PaceQuestion";
import { PurposeQuestion } from "./PurposeQuestion";
import { QuestionPage } from "./QuestionPage";
import { StageQuestion } from "./StageQuestion";
import { TopicQuestion } from "./TopicQuestion";

type Answers = Pick<LearnerProfile, "stage" | "background" | "purpose" | "area" | "topic">;
type Question = "stage" | "purpose" | "area" | "topic" | "pace";

const ONBOARDING: Question[] = ["stage", "purpose", "area", "topic", "pace"];
const NEW_PATH: Question[] = ONBOARDING.slice(1);
/** When the topic was already named, on the dashboard or in Explore. */
const CHOSEN_TOPIC: Question[] = ["purpose", "pace"];

/** Where each question stands on the walk from the garden to the desk. */
const PLACES: Record<Question, number> = { stage: 0, purpose: 1, area: 2, topic: 2.5, pace: 3 };

function titleOf(question: Question, { purpose, area }: Answers): string {
  if (question === "stage") return "What describes you best?";
  if (question === "purpose") return "What do you want from this?";
  if (question === "area") return "What do you want to learn?";
  if (question === "topic") return area && area !== "other" ? AREAS[area].question : "Your topic";
  return purpose === "today" ? "One last question." : "Learn at your own pace.";
}

function isAnswered(question: Question, { stage, background, purpose, area, topic }: Answers) {
  if (question === "stage") return stage === "other" ? Boolean(background.trim()) : Boolean(stage);
  if (question === "purpose") return Boolean(purpose);
  if (question === "area") return Boolean(area);
  if (question === "topic") return Boolean(topic.trim());
  return false;
}

/** Pages slide in from the right on the way forward. Every other move, such as Back, is reversed. */
function walkForward() {
  document.documentElement.dataset.walk = "forward";
  setTimeout(() => delete document.documentElement.dataset.walk, 700);
}

interface Props {
  /** The first-time questions are saved after each step. A later path is not. */
  onboarding: boolean;
  questions: Question[];
  start: Answers;
  step: number;
  defaults: Preferences;
}

function Questions({ onboarding, questions, start, step, defaults }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { data: usage } = useLoaded<Usage>(getUsage);
  const [answers, setAnswers] = useState(start);
  const [pace, setPace] = useState<Pace>({ ...defaults, level: "", target_date: "", details: "" });
  // Words typed instead of choosing a category.
  const [text, setText] = useState(start.area === "other" ? start.topic : "");
  const [missing, setMissing] = useState(false);

  // A step in the address cannot jump over an unanswered question.
  const reachable = questions.findIndex((question) => !isAnswered(question, answers));
  const index = Math.min(Math.max((Number(params.get("step")) || step) - 1, 0), reachable);
  const question = questions[index] ?? "pace";

  const change = (changes: Partial<Answers>) => setAnswers({ ...answers, ...changes });
  const goTo = (next: number) => {
    if (next > index) walkForward();
    // The state holds a topic chosen before these questions.
    setParams({ step: String(next + 1) }, { viewTransition: true, state: location.state });
  };

  const moving = useSubmit(async () => {
    if (question !== "pace") {
      let next = answers;
      let nextIndex = index + 1;
      if (question === "area") {
        const typed = text.trim();
        setMissing(!typed && !answers.area);
        if (!typed && !answers.area) return;
        if (typed) {
          // Typing the topic answers the next question too.
          next = { ...answers, area: areaOf(typed), topic: typed };
          nextIndex = index + 2;
          setAnswers(next);
        }
      }
      if (onboarding) await updateProfile({ ...next, step: nextIndex + 1 });
      goTo(nextIndex);
      return;
    }
    const { purpose, area, topic } = answers;
    if (!purpose || !area || !pace.level) return;
    const today = purpose === "today";
    const goal = await createGoal({
      ...pace,
      level: pace.level,
      daily_minutes: today ? null : pace.daily_minutes,
      target_date: (!today && pace.target_date) || null,
      statement: topic,
      area,
      purpose,
    });
    forget();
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
  const shown = ["background", "topic", "details", "target_date"].some((name) => fieldError(name));
  const { purpose, area, topic } = answers;

  return (
    <QuestionPage
      title={titleOf(question, answers)}
      intro={question === "pace" ? `For ${topic}.` : undefined}
      place={PLACES[question]}
      picture={question === "topic" && area && area !== "other" ? AREAS[area].picture : undefined}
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
      submitLabel={question === "pace" ? "Create my path" : "Continue"}
      busy={moving.busy}
      onBack={index > 0 ? () => goTo(index - 1) : undefined}
      onSubmit={(event: FormEvent) => moving.onSubmit(event)}
    >
      {error && !shown && <Notice tone="error">{error.message}</Notice>}
      {question === "stage" && (
        <StageQuestion {...answers} error={fieldError("background")} onChange={change} />
      )}
      {question === "purpose" && <PurposeQuestion purpose={purpose} onChange={change} />}
      {question === "area" && (
        <AreaQuestion
          area={area}
          text={text}
          error={missing ? "Choose a category, or type what you want to learn." : undefined}
          onText={(value) => {
            setText(value);
            setMissing(false);
          }}
          onArea={(next) => {
            setText("");
            setMissing(false);
            // A topic belongs to its category.
            if (next !== area) change({ area: next, topic: "" });
          }}
        />
      )}
      {question === "topic" && area && (
        <TopicQuestion
          key={area}
          area={area}
          topic={topic}
          error={fieldError("topic")}
          onChange={(next) => change({ topic: next })}
        />
      )}
      {question === "pace" && purpose && (
        <>
          <PaceQuestion
            topic={topic}
            purpose={purpose}
            pace={pace}
            onChange={setPace}
            errors={{ target_date: fieldError("target_date"), details: fieldError("details") }}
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
  // A choice made on the public site is only a start, so it never replaces an answer.
  if (!answers.area) Object.assign(answers, recall());
  return (
    <Questions
      onboarding
      questions={ONBOARDING}
      start={answers}
      step={step}
      defaults={data.defaults}
    />
  );
}

/** The same questions for every later path, without the one about the learner. */
export function NewPath() {
  const chosen = useLocation().state as { area: Area; topic: string } | null;
  const { data, error } = useLoaded<Loaded>(load);
  if (!data) return <FullPageMessage title={error ?? "Loading"} />;
  return (
    <Questions
      onboarding={false}
      questions={chosen ? CHOSEN_TOPIC : NEW_PATH}
      start={{
        stage: "",
        background: "",
        purpose: "",
        area: chosen?.area ?? "",
        topic: chosen?.topic ?? "",
      }}
      step={1}
      defaults={data.defaults}
    />
  );
}
