import type { ReactNode } from "react";

export function Notice({ tone, children }: { tone: "info" | "error"; children: ReactNode }) {
  const isError = tone === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-control px-4 py-3 ${
        isError ? "bg-danger-surface text-danger" : "bg-sage text-ink"
      }`}
    >
      {children}
    </p>
  );
}
