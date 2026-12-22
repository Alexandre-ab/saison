import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AlertsManager } from "@/components/alerts-manager";
import { EmailVerificationBanner } from "@/components/email-verification-banner";
import { ALERTS_PATH, buildAlertHref } from "@/lib/alerts";
import { isEmailVerified, requireUserForPage } from "@/lib/auth-helpers";
import { getUserAlerts } from "@/lib/deals-queries";
import { parseFeedFilters, type RawFeedSearchParams } from "@/lib/feed-filters";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Mes alertes — Saison" };

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<RawFeedSearchParams>;
}) {
  const { q, category, brand, size, maxPrice } = parseFeedFilters(await searchParams);
  const prefill = { q, category, brand, size, maxPrice };
  const href = buildAlertHref(prefill) ?? ALERTS_PATH;
  const user = await requireUserForPage(href);
  const [alerts, emailVerified] = await Promise.all([
    getUserAlerts(user.id),
    isEmailVerified(user.id),
  ]);

  return (
    <div className="space-y-8">
      <header>
        <Link
          href="/profile"
          className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Mon profil
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Mes alertes</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Reçois un e-mail dès qu&apos;une nouvelle offre correspond à tes critères. Tu reçois un
          e-mail par heure au maximum : les offres publiées dans l&apos;heure qui suit un envoi ne
          sont pas signalées, mais restent visibles dans le fil.
        </p>
      </header>

      {!emailVerified && (
        <EmailVerificationBanner notice="Tes alertes sont enregistrées, mais aucune ne te sera envoyée tant que ton adresse n'est pas confirmée." />
      )}

      {/* `key` : d'autres critères dans l'URL préremplissent à nouveau le formulaire */}
      <AlertsManager key={href} alerts={alerts} prefill={prefill} />
    </div>
  );
}
