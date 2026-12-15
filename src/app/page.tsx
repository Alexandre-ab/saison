import Link from "next/link";
import { CategoryPills } from "@/components/category-pills";
import { DealCard } from "@/components/deal-card";
import { FeedToolbar } from "@/components/feed-toolbar";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getCategoryLabel } from "@/lib/deals";
import { getHomeFeedDeals } from "@/lib/deals-queries";
import { parseFeedFilters, type RawFeedSearchParams } from "@/lib/feed-filters";

export const dynamic = "force-dynamic";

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
  const { deals, availableBrands, availableSizes, favoriteIds, now } =
    await getHomeFeedDeals(filters, currentUser?.id);

  const countLabel =
    deals.length > 1 ? `${deals.length} offres` : `${deals.length} offre`;

  const hasFilters = Boolean(
    filters.category ||
      filters.brand ||
      filters.size ||
      filters.minPrice !== undefined ||
      filters.maxPrice !== undefined ||
      filters.q
  );

  const filterKey = JSON.stringify(filters);

  return (
    <div className="space-y-5 sm:space-y-7">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {filters.category
              ? getCategoryLabel(filters.category)
              : "Les deals du moment"}
          </h1>
          <p className="text-sm text-muted">
            Compare les promos mode repérées par la communauté en un coup d&apos;œil.
          </p>
        </div>

        <span className="self-start rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-muted sm:self-auto">
          {countLabel}
        </span>
      </section>

      <CategoryPills filters={filters} />

      <FeedToolbar
        key={filterKey}
        filters={filters}
        availableBrands={availableBrands}
        availableSizes={availableSizes}
      />

      {deals.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
          <p>Aucune offre ne correspond à tes critères pour le moment.</p>
          {hasFilters && (
            <Link
              href="/"
              className="mt-3 inline-block font-medium text-foreground underline underline-offset-4"
            >
              Réinitialiser les filtres
            </Link>
          )}
        </div>
      ) : (
        <section
          aria-label="Liste des bons plans"
          className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4"
        >
          {deals.map((deal) => (
            <DealCard
              key={deal.id}
              deal={deal}
              now={now}
              isFavorited={favoriteIds.has(deal.id)}
              isAuthenticated={Boolean(currentUser)}
            />
          ))}
        </section>
      )}
    </div>
  );
}
