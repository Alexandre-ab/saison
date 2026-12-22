export default function AlertsLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Chargement des alertes">
      <div className="space-y-3 pt-12">
        <div className="h-8 w-44 animate-pulse rounded-lg bg-surface-muted" />
        <div className="h-4 w-full max-w-lg animate-pulse rounded bg-surface-muted" />
      </div>
      <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface" />
      <div className="h-40 animate-pulse rounded-3xl border border-border bg-surface" />
    </div>
  );
}
