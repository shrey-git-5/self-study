import { buttonClass, type ButtonVariant } from "../components/Button";
import { Icon } from "../components/Icon";

interface Props {
  url: string;
  label: string;
  variant?: ButtonVariant;
}

/** A PDF from the server, to read in a new tab or to save. */
export function PdfLinks({ url, label, variant = "primary" }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <a href={url} target="_blank" rel="noreferrer" className={buttonClass(variant)}>
        <Icon name="page" className="size-5" />
        {label}
      </a>
      <a
        href={`${url}?download=1`}
        aria-label={`Save: ${label}`}
        className="py-2 text-accent underline underline-offset-4"
      >
        Save it
      </a>
    </div>
  );
}
