import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FeedDealsList } from "@/components/feed-deals-list";
import { getCurrentUser } from "@/lib/auth-helpers";
import { findBrandBySlug } from "@/lib/brands";
import { getBrandFeedDeals, getPublishedBrands } from "@/lib/deals-queries";
import { serializeFeedPage } from "@/lib/feed-sql";
import { getSiteBaseUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

interface BrandPageProps {
  params: Promise<{ slug: string }>;
}

/** Une seule lecture en base pour les métadonnées et la page. */
const getBrand = cache(async (slug: string) => findBrandBySlug(slug, await getPublishedBrands()));

export async function generateMetadata({ params }: BrandPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [brand, baseUrl] = await Promise.all([getBrand(slug), getSiteBaseUrl()]);
  if (!brand) {
    return { title: "Marque introuvable — Saison", robots: { index: false, follow: false } };
  }

  const title = `Promos ${brand} : bons plans et codes promo — Saison`;
  const description = `Les bons plans ${brand} repérés et votés par la communauté Saison : prix, remises, tailles disponibles et codes promo.`;
  const url = `${baseUrl}/marque/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, type: "website", url, siteName: "Saison", locale: "fr_FR" },
  };
}

export default async function BrandPage({ params }: BrandPageProps) {
  const { slug } = await params;
  const brand = await getBrand(slug);
  if (!brand) notFound();

  const currentUser = await getCurrentUser();
  const { totalCount, ...page } = await getBrandFeedDeals(brand, currentUser?.id);
  // Filtres lus par « Voir plus » (`GET /api/deals`) ; la page elle-même les ignore.
  // Toutes les tailles : le total affiché ne dépend pas du profil.
  const feedHref = `/marque/${slug}?${new URLSearchParams({ brand, mySizes: "0" })}`;

  return (
    <div className="space-y-5 sm:space-y-7">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full pr-2 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 sm:min-h-8"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        Retour aux bons plans
      </Link>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{brand}</h1>
          <p className="text-sm text-muted">
            Les bons plans {brand} repérés par la communauté.
          </p>
        </div>
        <span className="shrink-0 self-start rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-muted sm:self-auto">
          {totalCount} offre{totalCount > 1 ? "s" : ""}
        </span>
      </header>

      <section aria-labelledby="brand-feed-heading">
        <h2 id="brand-feed-heading" className="sr-only">
          Offres {brand}
        </h2>
        <FeedDealsList
          key={slug}
          initialPage={serializeFeedPage(page)}
          totalCount={totalCount}
          view="grid"
          feedHref={feedHref}
          isAuthenticated={Boolean(currentUser)}
        />
      </section>
    </div>
  );
}
