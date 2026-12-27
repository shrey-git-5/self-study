import type { ReactNode } from "react";

export function Notice({ tone, children }: { tone: "info" | "error"; children: ReactNode }) {
  const isError = tone === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-control px-3 py-2.5 text-sm ${
        isError ? "bg-danger-surface text-danger" : "bg-surface text-ink"
      }`}
    >
      {children}
    </p>
  );
}
