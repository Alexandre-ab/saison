import Link from "next/link";
import { Flame } from "lucide-react";
import { BrandPills } from "@/components/brand-pills";
import { CategoryPills } from "@/components/category-pills";
import { DealCard } from "@/components/deal-card";
import { DealListRow } from "@/components/deal-list-row";
import { FeedPagination } from "@/components/feed-pagination";
import { FeedToolbar } from "@/components/feed-toolbar";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getCategoryLabel } from "@/lib/deals";
import { getHomeFeedDeals } from "@/lib/deals-queries";
import {
  buildFeedHref,
  hasActiveFeedFilters,
  parseFeedFilters,
  type RawFeedSearchParams,
} from "@/lib/feed-filters";

export const dynamic = "force-dynamic";

const gridClass = "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<RawFeedSearchParams>;
}) {
  const [params, currentUser] = await Promise.all([
    searchParams,
    getCurrentUser(),
  ]);
  const filters = parseFeedFilters(params);
  const {
    deals,
    totalCount,
    currentPage,
    totalPages,
    topDeals,
    availableBrands,
    availableSizes,
    favoriteIds,
    userVotes,
    now,
  } = await getHomeFeedDeals(filters, currentUser?.id);

  const isAuthenticated = Boolean(currentUser);
  const pageFilters = { ...filters, page: currentPage };
  const callbackUrl = buildFeedHref(pageFilters, {});
  const countLabel = `${totalCount} offre${totalCount > 1 ? "s" : ""}`;
  const categoryLabel = filters.category ? getCategoryLabel(filters.category) : null;

  const cardProps = (deal: (typeof deals)[number]) => ({
    deal,
    now,
    isFavorited: favoriteIds.has(deal.id),
    isAuthenticated,
    initialUserVote: userVotes.get(deal.id) ?? null,
    callbackUrl,
  });

  return (
    <div className="space-y-5 sm:space-y-7">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {categoryLabel ?? "Les deals du moment"}
          </h1>
          <p className="text-sm text-muted">
            Compare les promos mode repérées par la communauté en un coup d&apos;œil.
          </p>
        </div>

        <span className="self-start rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-muted sm:self-auto">
          {countLabel}
        </span>
      </section>

      <div className="space-y-3">
        <CategoryPills filters={filters} />
        <BrandPills filters={filters} availableBrands={availableBrands} />
      </div>

      <FeedToolbar
        filters={filters}
        availableBrands={availableBrands}
        availableSizes={availableSizes}
      />

      {topDeals.length > 0 && (
        <section aria-labelledby="tops-heading" className="space-y-3 sm:space-y-4">
          <h2
            id="tops-heading"
            className="flex items-center gap-2 text-lg font-bold tracking-tight"
          >
            <Flame className="h-4 w-4 text-hot" strokeWidth={1.75} aria-hidden="true" />
            Tops du moment
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {topDeals.map((deal) => (
              <DealCard key={deal.id} headingLevel="h3" {...cardProps(deal)} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="feed-heading" className="space-y-3 sm:space-y-4">
        <h2 id="feed-heading" className="text-lg font-bold tracking-tight">
          {categoryLabel ?? "Tous les bons plans"}
        </h2>

        {deals.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
            <p>Aucune offre ne correspond à tes critères pour le moment.</p>
            {hasActiveFeedFilters(filters) && (
              <Link
                href="/"
                className="mt-3 inline-block font-medium text-foreground underline underline-offset-4"
              >
                Réinitialiser les filtres
              </Link>
            )}
          </div>
        ) : filters.view === "list" ? (
          <div className="flex flex-col gap-3">
            {deals.map((deal) => (
              <DealListRow key={deal.id} {...cardProps(deal)} />
            ))}
          </div>
        ) : (
          <div className={gridClass}>
            {deals.map((deal) => (
              <DealCard key={deal.id} headingLevel="h3" {...cardProps(deal)} />
            ))}
          </div>
        )}

        <FeedPagination
          filters={pageFilters}
          currentPage={currentPage}
          totalPages={totalPages}
        />
      </section>
    </div>
  );
}
