import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { buttonVariants } from "@/components/ui/button";
import { VerifyEmailForm } from "@/components/verify-email-form";
import { authTokenSchema } from "@/lib/auth-tokens";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Confirmation d'adresse — Saison",
  robots: { index: false },
  // L'adresse contient le jeton : elle ne doit pas être transmise à un autre site
  referrer: "no-referrer",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const token = authTokenSchema.safeParse((await searchParams).token);

  return (
    <div className="py-6 sm:py-12">
      {token.success ? (
        <VerifyEmailForm token={token.data} />
      ) : (
        <AuthCard
          title="Lien incomplet"
          description="Ce lien n'est pas valide. Tu peux en recevoir un nouveau depuis ton profil."
        >
          <Link href="/profile" className={cn(buttonVariants(), "w-full")}>
            Aller à mon profil
          </Link>
        </AuthCard>
      )}
    </div>
  );
}
