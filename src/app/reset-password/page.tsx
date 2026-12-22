import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { buttonVariants } from "@/components/ui/button";
import { authTokenSchema } from "@/lib/auth-tokens";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Nouveau mot de passe — Saison",
  robots: { index: false },
  // L'adresse contient le jeton : elle ne doit pas être transmise à un autre site
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const token = authTokenSchema.safeParse((await searchParams).token);

  return (
    <div className="py-6 sm:py-12">
      {token.success ? (
        <ResetPasswordForm token={token.data} />
      ) : (
        <AuthCard title="Lien incomplet" description="Ce lien n'est pas valide. Demandes-en un nouveau.">
          <Link href="/forgot-password" className={cn(buttonVariants(), "w-full")}>
            Demander un nouveau lien
          </Link>
        </AuthCard>
      )}
    </div>
  );
}
