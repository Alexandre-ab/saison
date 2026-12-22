"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthCard, FormError } from "@/components/auth-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn, readApiError } from "@/lib/utils";

const CONTENT = {
  confirm: {
    title: "Confirme ton inscription",
    description: "Dernière étape pour recevoir chaque jour les 10 meilleures offres de la communauté.",
    action: "Confirmer mon inscription",
    pending: "Confirmation…",
    doneTitle: "Inscription confirmée",
    doneDescription: "Merci ! Tu recevras la prochaine sélection par e-mail.",
    fallback: "Impossible de confirmer ton inscription.",
  },
  unsubscribe: {
    title: "Se désinscrire",
    description: "Tu ne recevras plus la newsletter quotidienne de Saison.",
    action: "Me désinscrire",
    pending: "Désinscription…",
    doneTitle: "Désinscription confirmée",
    doneDescription: "Tu ne recevras plus la newsletter. Tu peux te réinscrire à tout moment en bas de page.",
    fallback: "Impossible de te désinscrire.",
  },
} as const;

/** Action au clic : un antivirus qui ouvre le lien de l'e-mail ne confirme ni ne désinscrit personne. */
export function NewsletterTokenForm({
  action,
  token,
}: {
  action: keyof typeof CONTENT;
  token: string;
}) {
  const content = CONTENT[action];
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/newsletter/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) {
        setError(await readApiError(res, content.fallback));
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
      <AuthCard title={content.doneTitle} description={content.doneDescription} announce>
        <Link href="/" className={cn(buttonVariants(), "w-full")}>
          Voir les bons plans
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={content.title} description={content.description}>
      <div className="space-y-4">
        <FormError message={error} />
        <Button type="button" onClick={submit} disabled={loading} className="w-full">
          {loading ? content.pending : content.action}
        </Button>
      </div>
    </AuthCard>
  );
}
