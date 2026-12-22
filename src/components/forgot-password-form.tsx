"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthCard, FormError } from "@/components/auth-card";
import { isTurnstileEnabled, TurnstileWidget } from "@/components/turnstile-widget";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FORGOT_PASSWORD_NEUTRAL_MESSAGE } from "@/lib/auth-schemas";
import { cn, readApiError } from "@/lib/utils";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = useState(0);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (isTurnstileEnabled && !turnstileToken) {
      setError("Termine la vérification anti-robot avant de continuer.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, turnstileToken: turnstileToken ?? undefined }),
      });
      if (!res.ok) {
        setError(await readApiError(res, "Impossible d'envoyer le lien."));
        setTurnstileToken(null);
        setTurnstileKey((key) => key + 1);
        return;
      }
      setSent(true);
    } catch {
      setError("Une erreur est survenue. Réessaie dans un instant.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthCard title="Vérifie ta boîte mail" description={FORGOT_PASSWORD_NEUTRAL_MESSAGE} announce>
        <Link href="/login" className={cn(buttonVariants(), "w-full")}>
          Retour à la connexion
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Mot de passe oublié"
      description="Indique l'adresse de ton compte : nous t'enverrons un lien pour choisir un nouveau mot de passe."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-medium text-foreground">
            Email
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="toi@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />
        <FormError message={error} />

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Envoi du lien…" : "Recevoir un lien"}
        </Button>
      </form>

      <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }), "w-full")}>
        Retour à la connexion
      </Link>
    </AuthCard>
  );
}
