export default function HomeLoading() {
  return (
    <div className="space-y-5 sm:space-y-7" aria-busy="true" aria-label="Chargement des bons plans">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-52 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-lg bg-surface-muted" />
        </div>
        <div className="h-6 w-20 animate-pulse rounded-full bg-surface-muted" />
      </div>

      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-9 w-20 animate-pulse rounded-full bg-surface-muted"
          />
        ))}
      </div>

      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="h-11 w-full animate-pulse rounded-full bg-surface-muted lg:max-w-md" />
        <div className="flex gap-2">
          <div className="h-10 w-60 animate-pulse rounded-full bg-surface-muted" />
          <div className="h-10 w-24 animate-pulse rounded-full bg-surface-muted" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-border bg-surface"
          >
            <div className="aspect-[3/4] w-full animate-pulse bg-surface-muted" />
            <div className="space-y-2.5 p-3 sm:p-4">
              <div className="h-3 w-20 animate-pulse rounded bg-surface-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
              <div className="h-5 w-24 animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
