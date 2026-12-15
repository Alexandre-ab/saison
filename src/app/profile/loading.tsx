export default function ProfileLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Chargement du profil">
      <div className="flex items-center justify-between gap-4 rounded-3xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 animate-pulse rounded-full bg-surface-muted" />
          <div className="space-y-2">
            <div className="h-6 w-36 animate-pulse rounded-lg bg-surface-muted" />
            <div className="h-4 w-48 animate-pulse rounded bg-surface-muted" />
          </div>
        </div>
        <div className="hidden h-10 w-40 animate-pulse rounded-full bg-surface-muted sm:block" />
      </div>

      <div className="flex gap-2">
        <div className="h-10 w-36 animate-pulse rounded-full bg-surface-muted" />
        <div className="h-10 w-32 animate-pulse rounded-full bg-surface-muted" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-border bg-surface"
          >
            <div className="aspect-[3/4] w-full animate-pulse bg-surface-muted" />
            <div className="space-y-2 p-3 sm:p-4">
              <div className="h-3 w-20 animate-pulse rounded bg-surface-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
