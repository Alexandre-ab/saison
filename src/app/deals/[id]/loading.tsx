export default function DealDetailLoading() {
  return (
    <div className="space-y-10" aria-busy="true" aria-label="Chargement du bon plan">
      <div className="flex items-center justify-between">
        <div className="h-8 w-36 animate-pulse rounded-full bg-surface-muted" />
        <div className="h-9 w-28 animate-pulse rounded-full bg-surface-muted" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <div className="aspect-[3/4] w-full animate-pulse rounded-3xl bg-surface-muted" />
        </div>

        <div className="lg:col-span-6">
          <div className="space-y-6 rounded-3xl border border-border bg-surface p-6 sm:p-8">
            <div className="space-y-2">
              <div className="h-3 w-28 animate-pulse rounded bg-surface-muted" />
              <div className="h-8 w-4/5 animate-pulse rounded-xl bg-surface-muted" />
            </div>
            <div className="h-24 w-full animate-pulse rounded-2xl bg-surface-muted" />
            <div className="flex gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-8 w-12 animate-pulse rounded-full bg-surface-muted"
                />
              ))}
            </div>
            <div className="h-12 w-full animate-pulse rounded-full bg-surface-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}
