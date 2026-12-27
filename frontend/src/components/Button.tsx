import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "px-4 bg-accent text-white hover:bg-accent-strong active:bg-accent-strong",
  secondary: "px-4 border border-control bg-white text-ink hover:bg-surface",
  text: "text-accent underline underline-offset-4 hover:text-accent-strong",
};

interface Props extends ComponentProps<"button"> {
  variant?: keyof typeof VARIANTS;
  busy?: boolean;
}

export function Button({
  variant = "primary",
  busy = false,
  disabled,
  className = "",
  type = "button",
  ...props
}: Props) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || busy}
      aria-busy={busy}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-control font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
    />
  );
}
