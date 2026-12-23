"use client";

import { useRef, useState } from "react";
import { DealCard } from "@/components/deal-card";
import { DealListRow } from "@/components/deal-list-row";
import { Button } from "@/components/ui/button";
import type { ViewMode } from "@/lib/feed-filters";
import type { SerializedFeedPage } from "@/lib/feed-sql";

interface FeedDealsListProps {
  initialPage: SerializedFeedPage;
  totalCount: number;
  view: ViewMode;
  /** URL du fil courant (filtres, tri, vue) : base de « Voir plus » et retour après connexion. */
  feedHref: string;
  isAuthenticated: boolean;
}

/** Ajoute une page à la suite, sans doublon (une offre peut changer de rang entre deux pages). */
function appendPage(current: SerializedFeedPage, next: SerializedFeedPage): SerializedFeedPage {
  const seen = new Set(current.deals.map((deal) => deal.id));
  return {
    deals: [...current.deals, ...next.deals.filter((deal) => !seen.has(deal.id))],
    nextCursor: next.nextCursor,
    favoriteIds: [...current.favoriteIds, ...next.favoriteIds],
    userVotes: { ...current.userVotes, ...next.userVotes },
    now: next.now,
  };
}

export function FeedDealsList({
  initialPage,
  totalCount,
  view,
  feedHref,
  isAuthenticated,
}: FeedDealsListProps) {
  const inFlightRef = useRef(false);
  // null tant que « Voir plus » n'a pas servi : le serveur reste seule source de la 1re page
  const [loadedFeed, setLoadedFeed] = useState<SerializedFeedPage | null>(null);
  // Températures reçues après un vote, jusqu'aux prochaines données fraîches du serveur
  const [votedTemperatures, setVotedTemperatures] = useState<Record<string, number>>({});
  const [syncedPage, setSyncedPage] = useState(initialPage);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const feed = loadedFeed ?? initialPage;
  const now = new Date(feed.now);
  const favoriteIds = new Set(feed.favoriteIds);
  // Après un router.refresh(), la 1re page reçoit des données fraîches sans changer l'ordre affiché
  const freshDeals = new Map(initialPage.deals.map((deal) => [deal.id, deal]));
  if (syncedPage !== initialPage) {
    setSyncedPage(initialPage);
    setVotedTemperatures((current) =>
      Object.fromEntries(Object.entries(current).filter(([id]) => !freshDeals.has(id)))
    );
  }
  const deals = feed.deals.map((loaded) => {
    const deal = freshDeals.get(loaded.id) ?? loaded;
    return { ...deal, temperature: votedTemperatures[deal.id] ?? deal.temperature };
  });

  async function loadMore() {
    if (inFlightRef.current || !feed.nextCursor) return;
    inFlightRef.current = true;
    setPending(true);
    setFailed(false);

    try {
      const query = new URLSearchParams(feedHref.split("?")[1]);
      query.set("cursor", feed.nextCursor);
      const res = await fetch(`/api/deals?${query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = (await res.json()) as SerializedFeedPage;
      setLoadedFeed((current) => appendPage(current ?? feed, next));
    } catch {
      setFailed(true);
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  }

  function handleTemperatureChange(dealId: string, temperature: number) {
    setVotedTemperatures((current) => ({ ...current, [dealId]: temperature }));
  }

  const items = deals.map((deal) => ({
    deal: { ...deal, expiresAt: deal.expiresAt ? new Date(deal.expiresAt) : null },
    now,
    isFavorited: favoriteIds.has(deal.id),
    isAuthenticated,
    initialUserVote: feed.userVotes[deal.id] ?? null,
    callbackUrl: feedHref,
    onTemperatureChange: handleTemperatureChange,
  }));

  const hasSeveralPages = loadedFeed !== null || feed.nextCursor !== null;
  const progressLabel = feed.nextCursor
    ? `${deals.length} sur ${Math.max(totalCount, deals.length)} offres affichées`
    : "Toutes les offres sont affichées";

  return (
    <>
      {view === "list" ? (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <DealListRow key={item.deal.id} {...item} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <DealCard key={item.deal.id} headingLevel="h3" {...item} />
          ))}
        </div>
      )}

      {hasSeveralPages && (
        <div className="flex flex-col items-center gap-3 pt-3">
          <div aria-live="polite" className="space-y-1 text-center text-xs text-muted">
            <p>{progressLabel}</p>
            {failed && (
              <p className="text-hot">Impossible de charger la suite. Vérifie ta connexion.</p>
            )}
          </div>
          {feed.nextCursor && (
            // aria-disabled plutôt que disabled : le focus clavier reste sur le bouton
            <Button
              type="button"
              variant="outline"
              onClick={loadMore}
              aria-disabled={pending}
              aria-busy={pending}
              className="min-h-11 min-w-40 aria-disabled:opacity-50 motion-reduce:transform-none"
            >
              {pending ? "Chargement…" : failed ? "Réessayer" : "Voir plus"}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
