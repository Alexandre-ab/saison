"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthCard, FormError } from "@/components/auth-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn, readApiError } from "@/lib/utils";

/** Confirmation au clic : un antivirus qui ouvre le lien de l'e-mail ne consomme pas le jeton. */
export function VerifyEmailForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function confirm() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) {
        setError(await readApiError(res, "Impossible de confirmer ton adresse."));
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
      <AuthCard title="Adresse confirmée" description="Merci, ton adresse e-mail est vérifiée." announce>
        <div className="flex flex-col gap-2">
          <Link href="/" className={cn(buttonVariants(), "w-full")}>
            Voir les bons plans
          </Link>
          <Link href="/profile" className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
            Aller à mon profil
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Confirme ton adresse"
      description="Dernière étape : confirme que cette adresse e-mail est bien la tienne."
    >
      <div className="space-y-4">
        <FormError message={error} />
        <Button type="button" onClick={confirm} disabled={loading} className="w-full">
          {loading ? "Confirmation…" : "Confirmer mon adresse e-mail"}
        </Button>
        {error && (
          <Link href="/profile" className={cn(buttonVariants({ variant: "ghost" }), "w-full")}>
            Recevoir un nouveau lien
          </Link>
        )}
      </div>
    </AuthCard>
  );
}
