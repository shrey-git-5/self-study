import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";

import { type Area, areaOf } from "../learning/areas";
import { Button } from "./Button";
import { TopicSearch } from "./TopicSearch";

/** Any topic in the learner's own words. The next page asks what they want from it. */
export function StartTopic() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  function start(event: FormEvent) {
    event.preventDefault();
    const topic = text.trim();
    const chosen: { area: Area; topic: string } | undefined = topic
      ? { area: areaOf(topic), topic }
      : undefined;
    void navigate("/goals/new", { state: chosen, viewTransition: true });
  }
  return (
    <form onSubmit={start} className="grid items-start gap-3 sm:grid-cols-[1fr_auto]">
      <TopicSearch
        label="Type what you want to learn"
        placeholder="What do you want to learn?"
        value={text}
        onChange={setText}
      />
      <Button type="submit" className="min-h-14">
        Create a path
      </Button>
    </form>
  );
}
