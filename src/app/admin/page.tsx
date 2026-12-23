import type { Metadata } from "next";
import Link from "next/link";
import { AdminFeedImport } from "@/components/admin-feed-import";
import { AdminFeedsPanel } from "@/components/admin-feeds-panel";
import { AdminMerchantsPanel } from "@/components/admin-merchants-panel";
import { AdminModerationQueue } from "@/components/admin-moderation-queue";
import { requireAdminForPage } from "@/lib/admin";
import { getAdminDashboardData } from "@/lib/admin-queries";
import { REPORT_HIDE_THRESHOLD } from "@/lib/report-schemas";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Administration — Saison",
  robots: { index: false, follow: false },
};

const numberFormat = new Intl.NumberFormat("fr-FR");

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center text-sm text-muted">{children}</p>;
}

export default async function AdminPage() {
  await requireAdminForPage();
  const {
    clicks,
    topDeals,
    topDomains,
    merchants,
    pendingDeals,
    feedPublished,
    feedSources,
    reportedDeals,
  } = await getAdminDashboardData();

  const stats = [
    { label: "7 derniers jours", value: clicks.last7Days },
    { label: "30 derniers jours", value: clicks.last30Days },
    { label: "Total", value: clicks.total },
  ];

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Administration</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Modération, affiliation &amp; clics</h1>
      </header>

      <section aria-label="File de validation" className="grid grid-cols-2 gap-2 sm:gap-4">
        {[
          { label: "Offres en attente", value: pendingDeals.length, alert: pendingDeals.length > 0 },
          { label: "Offres de flux publiées", value: feedPublished, alert: false },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-surface p-3 sm:rounded-3xl sm:p-5">
            <p className={cn("text-2xl font-bold tabular-nums tracking-tight sm:text-3xl", stat.alert && "text-hot")}>
              {numberFormat.format(stat.value)}
            </p>
            <p className="mt-1 text-[11px] text-muted sm:text-xs">{stat.label}</p>
          </div>
        ))}
      </section>

      <Section
        title="File de validation"
        hint="Offres de flux officiels, premières offres des nouveaux membres et offres masquées après signalements : vérifie chez le marchand puis publie ou rejette."
      >
        <AdminModerationQueue deals={pendingDeals} />
      </Section>

      <Section
        title="Signalements récents"
        hint={`Masquage automatique à ${REPORT_HIDE_THRESHOLD} signalements. Clore, publier ou rejeter une offre efface ses signalements.`}
      >
        <AdminModerationQueue deals={reportedDeals} reported />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="Importer un export"
          hint="Fichier CSV ou JSON fourni par un réseau ou un marchand : analysé dans ton navigateur, puis envoyé dans la file."
        >
          <AdminFeedImport />
        </Section>

        <Section
          title="Sources de flux"
          hint="Flux officiels synchronisés automatiquement toutes les 6 h (GitHub Action) vers la file de validation."
        >
          <AdminFeedsPanel sources={feedSources} />
        </Section>
      </div>

      <section aria-label="Clics sortants" className="grid grid-cols-3 gap-2 sm:gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-surface p-3 sm:rounded-3xl sm:p-5">
            <p className="text-2xl font-bold tabular-nums tracking-tight sm:text-3xl">
              {numberFormat.format(stat.value)}
            </p>
            <p className="mt-1 text-[11px] text-muted sm:text-xs">{stat.label}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Top bons plans" hint="Les 10 offres les plus cliquées.">
          {topDeals.length === 0 ? (
            <EmptyState>Aucun clic sortant pour l&apos;instant.</EmptyState>
          ) : (
            <ol className="divide-y divide-border">
              {topDeals.map((deal, index) => (
                <li key={deal.id}>
                  <Link
                    href={`/deals/${deal.id}`}
                    className="flex min-h-11 items-center gap-3 rounded-xl py-2 transition-colors duration-150 hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
                  >
                    <span className="w-5 shrink-0 text-xs tabular-nums text-muted">{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{deal.title}</span>
                      <span className="block truncate text-xs text-muted">{deal.brand}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">
                      {numberFormat.format(deal.clicks)}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Section>

        <Section title="Boutiques les plus cliquées" hint="Boutiques de ces 10 offres : repère les marchands à signer en direct.">
          {topDomains.length === 0 ? (
            <EmptyState>Aucune boutique cliquée pour l&apos;instant.</EmptyState>
          ) : (
            <ol className="divide-y divide-border">
              {topDomains.map((row) => (
                <li key={row.domain} className="flex min-h-11 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{row.domain}</span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      row.hasProgram ? "bg-surface-muted text-muted" : "border border-hot/30 text-hot"
                    )}
                  >
                    {row.hasProgram ? "Affilié" : "À signer"}
                  </span>
                  <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums">
                    {numberFormat.format(row.clicks)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Section>
      </div>

      <Section title="Programmes marchands" hint="Les liens sortants des domaines actifs sont convertis en liens affiliés.">
        <AdminMerchantsPanel merchants={merchants} />
      </Section>
    </div>
  );
}
