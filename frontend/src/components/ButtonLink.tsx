import type { ComponentProps } from "react";
import { Link } from "react-router";

import { buttonClass, type ButtonVariant } from "./Button";

interface Props extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
}

/** Looks like a button, for actions that only go to another page. */
export function ButtonLink({ variant = "primary", className = "", ...props }: Props) {
  return <Link viewTransition {...props} className={buttonClass(variant, className)} />;
}
