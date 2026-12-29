import { Choices } from "../components/Choices";
import { TopicSearch } from "../components/TopicSearch";
import { type Area, AREAS } from "../learning/areas";

interface Props {
  area: Area | "";
  text: string;
  error?: string;
  onText: (text: string) => void;
  onArea: (area: Area) => void;
}

export function AreaQuestion({ area, text, error, onText, onArea }: Props) {
  return (
    <>
      <TopicSearch
        label="Type what you want to learn"
        placeholder="Type anything, or choose a category"
        value={text}
        error={error}
        onChange={onText}
      />
      <Choices
        legend="Categories"
        hideLegend
        options={AREAS}
        value={text.trim() || area === "other" ? "" : area}
        onChange={onArea}
        columns="grid-cols-2 md:grid-cols-3 xl:grid-cols-5"
        optional
        pictureName="subject"
      />
    </>
  );
}
