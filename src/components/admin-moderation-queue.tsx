"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, RotateCcw, X } from "lucide-react";
import { ReferencePrice } from "@/components/reference-price";
import { formatPriceEur, getDealPricing, getSafeExternalUrl } from "@/lib/deals";
import { getResizedImageSrc } from "@/lib/image-resize";
import { cn } from "@/lib/utils";

export interface ModerationDeal {
  id: string;
  title: string;
  brand: string;
  imageUrl: string;
  shopUrl: string;
  originalPriceCents: number;
  promoPriceCents: number;
  lowestPrice30dCents: number | null;
  source: string;
  /** Présent dans la section « Signalements récents ». */
  reports?: { count: number; reasons: string; hidden: boolean; expired: boolean };
}

type Decision = "published" | "rejected";

const actionClass =
  "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-[background-color,opacity,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 cursor-pointer";

/** File de décision admin : offres en attente, ou offres signalées si `reported`. */
export function AdminModerationQueue({
  deals,
  reported = false,
}: {
  deals: ModerationDeal[];
  reported?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(deals);
  const [prevDeals, setPrevDeals] = useState(deals);
  // Resynchronise après router.refresh() (ex. nouvel import) sans perdre le message affiché
  if (deals !== prevDeals) {
    setPrevDeals(deals);
    setItems(deals);
  }
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  async function decide(deal: ModerationDeal, status: Decision, clearExpiration = false) {
    const online = deal.reports?.hidden === false;
    setBusyId(deal.id);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/deals/${deal.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, clearExpiration }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setMessage({ text: data.error ?? "Action impossible.", error: true });
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== deal.id));
      const outcome =
        status === "rejected" ? "rejetée" : clearExpiration ? "réactivée" : online ? "reste en ligne" : "publiée";
      setMessage({ text: `« ${deal.title} » ${outcome}.` });
      router.refresh();
    } catch {
      setMessage({ text: "Erreur réseau. Réessaie.", error: true });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        <strong className="text-foreground tabular-nums">{items.length}</strong>{" "}
        {items.length > 1 ? "offres" : "offre"}{" "}
        {!reported ? "en attente" : items.length > 1 ? "signalées" : "signalée"}
      </p>

      <p
        aria-live="polite"
        className={cn("min-h-4 text-xs font-medium", message?.error ? "text-hot" : "text-muted")}
      >
        {message?.text}
      </p>

      {items.length === 0 ? (
        <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center text-sm text-muted">
          {reported ? "Aucun signalement à traiter." : "Rien à valider pour l'instant."}
        </p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {items.map((deal) => {
            const pricing = getDealPricing(deal);
            const shopUrl = getSafeExternalUrl(deal.shopUrl);
            const busy = busyId === deal.id;
            return (
              <li key={deal.id} className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap">
                <Link
                  href={`/deals/${deal.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
                >
                  <span className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-muted">
                    <Image src={getResizedImageSrc(deal.imageUrl, 480)} alt="" fill sizes="56px" className="object-cover" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-medium uppercase tracking-wider text-muted">
                      {deal.brand}
                      {deal.source === "feed" && " · Flux"}
                    </span>
                    <span className="block truncate text-sm font-medium">{deal.title}</span>
                    <span className="mt-0.5 flex items-baseline gap-2 text-xs">
                      <span className="font-semibold">{formatPriceEur(deal.promoPriceCents)}</span>
                      <ReferencePrice pricing={pricing} />
                      {pricing.discountPercent > 0 && (
                        <span className="font-semibold text-hot">-{pricing.discountPercent}%</span>
                      )}
                    </span>
                    {deal.reports && (
                      <span className="mt-1 block text-xs text-muted">
                        <strong className="font-semibold text-hot">
                          {deal.reports.count} signalement{deal.reports.count > 1 && "s"}
                          {deal.reports.hidden && " · Masquée"}
                          {deal.reports.expired && " · Expirée"}
                        </strong>{" "}
                        — {deal.reports.reasons}
                      </span>
                    )}
                  </span>
                </Link>

                <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                  {shopUrl && (
                    <a
                      href={shopUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      aria-label={`Vérifier « ${deal.title} » chez le marchand`}
                      title="Vérifier chez le marchand"
                      className={cn(actionClass, "border border-input-border bg-surface px-0 text-muted hover:text-foreground")}
                    >
                      <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => decide(deal, "rejected")}
                    className={cn(actionClass, "border border-input-border bg-surface text-foreground hover:border-hot hover:text-hot")}
                  >
                    <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    Rejeter
                  </button>
                  {deal.reports?.expired && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decide(deal, "published", true)}
                      title="Publier et retirer la date d'expiration"
                      className={cn(actionClass, "border border-input-border bg-surface text-foreground hover:border-foreground")}
                    >
                      <RotateCcw className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      Réactiver
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => decide(deal, "published")}
                    className={cn(actionClass, "bg-foreground text-surface hover:bg-foreground/90")}
                  >
                    <Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    {deal.reports && !deal.reports.hidden ? "Clore" : "Publier"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
