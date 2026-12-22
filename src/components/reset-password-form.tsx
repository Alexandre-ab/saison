"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthCard, FormError } from "@/components/auth-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, readApiError } from "@/lib/utils";

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmation) {
      setError("Les deux mots de passe sont différents.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      if (!res.ok) {
        setError(await readApiError(res, "Impossible de changer ton mot de passe."));
        return;
      }
      setDone(true);
    } catch {
      setError("Une erreur est survenue. Réessaie dans un instant.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthCard
        title="Mot de passe modifié"
        description="Tu peux te connecter avec ton nouveau mot de passe."
        announce
      >
        <Link href="/login" className={cn(buttonVariants(), "w-full")}>
          Se connecter
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Nouveau mot de passe" description="Choisis un mot de passe d'au moins 8 caractères.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="password" className="text-xs font-medium text-foreground">
            Nouveau mot de passe
          </label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={100}
            placeholder="8 caractères minimum"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="confirmation" className="text-xs font-medium text-foreground">
            Confirmer le mot de passe
          </label>
          <Input
            id="confirmation"
            name="confirmation"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={100}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </div>

        <FormError message={error} />

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Enregistrement…" : "Changer mon mot de passe"}
        </Button>
      </form>

      <Link href="/forgot-password" className={cn(buttonVariants({ variant: "ghost" }), "w-full")}>
        Demander un nouveau lien
      </Link>
    </AuthCard>
  );
}
