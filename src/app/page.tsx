import Link from "next/link";
import { CategoryPills } from "@/components/category-pills";
import { DealCard } from "@/components/deal-card";
import { getCategoryLabel, parseCategoryFilter } from "@/lib/deals";
import { getHomeFeedDeals } from "@/lib/deals-queries";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const params = await searchParams;
  const activeCategory = parseCategoryFilter(params.category);
  const { deals, now } = await getHomeFeedDeals(activeCategory);

  const countLabel =
    deals.length > 1 ? `${deals.length} offres` : `${deals.length} offre`;

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {activeCategory
              ? getCategoryLabel(activeCategory)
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

      <CategoryPills activeCategory={activeCategory} />

      {deals.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
          <p>Aucune offre dans cette catégorie pour le moment.</p>
          {activeCategory && (
            <Link
              href="/"
              className="mt-3 inline-block font-medium text-foreground underline underline-offset-4"
            >
              Voir toutes les offres
            </Link>
          )}
        </div>
      ) : (
        <section
          aria-label="Liste des bons plans"
          className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4"
        >
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} now={now} />
          ))}
        </section>
      )}
    </div>
  );
}
