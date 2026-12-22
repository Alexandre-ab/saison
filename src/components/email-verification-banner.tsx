"use client";

import { useState } from "react";
import { MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, readApiError } from "@/lib/utils";

type Feedback = { text: string; isError: boolean };

/** `notice` : conséquence propre à la page, affichée avant la marche à suivre. */
export function EmailVerificationBanner({ notice }: { notice?: string }) {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function resend() {
    if (pending) return;
    setPending(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/auth/resend-verification", { method: "POST" });
      if (!res.ok) {
        setFeedback({ text: await readApiError(res, "Impossible d'envoyer le lien."), isError: true });
        return;
      }
      const { message } = (await res.json()) as { message: string };
      setFeedback({ text: message, isError: false });
    } catch {
      setFeedback({ text: "Erreur réseau. Réessaie.", isError: true });
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-labelledby="email-verification-heading"
      className="flex flex-col gap-4 rounded-3xl border border-border bg-surface-muted p-6 sm:flex-row sm:items-center sm:justify-between sm:px-8"
    >
      <div className="flex min-w-0 gap-3">
        <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-hot" strokeWidth={1.75} aria-hidden="true" />
        <div className="space-y-1">
          <h2 id="email-verification-heading" className="text-sm font-semibold">
            Adresse e-mail non vérifiée
          </h2>
          <p className="text-sm text-muted">
            {notice && `${notice} `}
            Ouvre le lien reçu par e-mail pour la confirmer. Il est valable 1 heure.
          </p>
          <p
            aria-live="polite"
            className={cn("text-xs font-medium", feedback?.isError ? "text-hot" : "text-foreground")}
          >
            {feedback?.text}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={resend}
        aria-disabled={pending}
        aria-busy={pending}
        className="shrink-0 aria-disabled:opacity-50"
      >
        {pending ? "Envoi…" : "Renvoyer le lien"}
      </Button>
    </section>
  );
}
