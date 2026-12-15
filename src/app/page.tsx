import { DealCard } from "@/components/deal-card";
import { getHomeFeedDeals } from "@/lib/deals-queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { deals, now } = await getHomeFeedDeals();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-baseline gap-2.5">
            <span className="text-xl font-bold tracking-tight">Drip Deals</span>
            <span className="hidden text-xs text-muted sm:inline">
              Bons plans mode &amp; sneakers
            </span>
          </div>

          <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-muted">
            {deals.length} offres
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="mb-8 space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Les deals du moment
          </h1>
          <p className="text-sm text-muted">
            Compare les promos mode repérées par la communauté en un coup d&apos;œil.
          </p>
        </section>

        {deals.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-12 text-center text-sm text-muted">
            Aucun deal pour le moment. Lance{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-foreground">
              npm run db:seed
            </code>{" "}
            pour charger des exemples.
          </div>
        ) : (
          <section
            aria-label="Liste des bons plans"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} now={now} />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
