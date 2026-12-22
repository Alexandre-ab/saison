import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { NewsletterTokenForm } from "@/components/newsletter-token-form";
import { buttonVariants } from "@/components/ui/button";
import { unsubscribeTokenSchema } from "@/lib/newsletter";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Désinscription de la newsletter — Saison",
  robots: { index: false },
  // L'adresse contient le jeton : elle ne doit pas être transmise à un autre site
  referrer: "no-referrer",
};

export default async function NewsletterUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const token = unsubscribeTokenSchema.safeParse((await searchParams).token);

  return (
    <div className="py-6 sm:py-12">
      {token.success ? (
        <NewsletterTokenForm action="unsubscribe" token={token.data} />
      ) : (
        <AuthCard
          title="Lien incomplet"
          description="Ce lien n'est pas valide. Utilise celui qui se trouve en bas de la dernière newsletter reçue."
        >
          <Link href="/" className={cn(buttonVariants(), "w-full")}>
            Voir les bons plans
          </Link>
        </AuthCard>
      )}
    </div>
  );
}
