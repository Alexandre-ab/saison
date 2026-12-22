"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { isTurnstileEnabled, TurnstileWidget } from "@/components/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, readApiError } from "@/lib/utils";

export function NewsletterForm() {
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  // Le formulaire est sur toutes les pages : Turnstile n'est chargé que si le visiteur s'en sert
  const [engaged, setEngaged] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = useState(0);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isTurnstileEnabled && !turnstileToken) {
      setFeedback({ ok: false, message: "Termine la vérification anti-robot avant de continuer." });
      return;
    }

    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, turnstileToken: turnstileToken ?? undefined }),
      });
      if (!res.ok) {
        setFeedback({ ok: false, message: await readApiError(res, "Impossible de t'inscrire.") });
        return;
      }
      const { message } = (await res.json()) as { message: string };
      setFeedback({ ok: true, message });
      setEmail("");
    } catch {
      setFeedback({ ok: false, message: "Une erreur est survenue. Réessaie dans un instant." });
    } finally {
      setLoading(false);
      setTurnstileToken(null);
      setTurnstileKey((key) => key + 1);
    }
  }

  return (
    <form onSubmit={handleSubmit} onFocus={() => setEngaged(true)} className="w-full space-y-2 sm:max-w-md">
      <label htmlFor={emailId} className="block text-sm font-semibold text-foreground">
        Les 10 meilleures offres, chaque jour par e-mail
      </label>
      <div className="flex flex-col gap-2 min-[400px]:flex-row">
        <Input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="toi@exemple.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-w-0 sm:h-11"
        />
        <Button type="submit" disabled={loading} className="shrink-0 sm:h-11">
          {loading ? "Envoi…" : "M'inscrire"}
        </Button>
      </div>
      {engaged && <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />}
      <p aria-live="polite" className={cn("text-xs", feedback?.ok ? "text-foreground" : "text-hot")}>
        {feedback?.message}
      </p>
      <p className="text-xs text-muted">
        Désinscription en 1 clic depuis chaque e-mail.{" "}
        <Link href="/confidentialite" className="underline underline-offset-2 hover:text-foreground">
          Confidentialité
        </Link>
      </p>
    </form>
  );
}
