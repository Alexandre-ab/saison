import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { NewsletterTokenForm } from "@/components/newsletter-token-form";
import { buttonVariants } from "@/components/ui/button";
import { authTokenSchema } from "@/lib/auth-tokens";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Confirmation de la newsletter — Saison",
  robots: { index: false },
  // L'adresse contient le jeton : elle ne doit pas être transmise à un autre site
  referrer: "no-referrer",
};

export default async function NewsletterConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const token = authTokenSchema.safeParse((await searchParams).token);

  return (
    <div className="py-6 sm:py-12">
      {token.success ? (
        <NewsletterTokenForm action="confirm" token={token.data} />
      ) : (
        <AuthCard
          title="Lien incomplet"
          description="Ce lien n'est pas valide. Tu peux en recevoir un nouveau avec le formulaire en bas de page."
        >
          <Link href="/" className={cn(buttonVariants(), "w-full")}>
            Voir les bons plans
          </Link>
        </AuthCard>
      )}
    </div>
  );
}
