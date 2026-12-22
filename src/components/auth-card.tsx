import type { ReactNode } from "react";
import { focusOnMount } from "@/lib/utils";

/** Carte des pages de compte. `announce` place le focus sur le titre quand la carte remplace un formulaire. */
export function AuthCard({
  title,
  description,
  announce = false,
  children,
}: {
  title: string;
  description: ReactNode;
  announce?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-md space-y-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <div
        ref={announce ? focusOnMount : undefined}
        tabIndex={announce ? -1 : undefined}
        className="space-y-1 focus:outline-none"
      >
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-sm text-muted">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-hot/25 bg-hot/10 px-3.5 py-2.5 text-xs font-medium text-hot"
    >
      {message}
    </p>
  );
}
