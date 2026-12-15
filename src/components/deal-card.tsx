import Image from "next/image";
import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  calculateDiscountPercent,
  formatPriceEur,
  getCategoryLabel,
  getExpirationInfo,
  getTemperatureTier,
} from "@/lib/deals";
import { cn } from "@/lib/utils";

export interface DealCardItem {
  id: string;
  title: string;
  brand: string;
  category: string;
  language: string;
  originalPriceCents: number;
  promoPriceCents: number;
  imageUrl: string;
  expiresAt: Date | null;
  temperature: number;
}

export function DealCard({ deal, now }: { deal: DealCardItem; now: Date }) {
  const discount = calculateDiscountPercent(
    deal.originalPriceCents,
    deal.promoPriceCents
  );
  const tier = getTemperatureTier(deal.temperature);
  const expiration = getExpirationInfo(deal.expiresAt, now);

  const tierVariant =
    tier.tone === "cold"
      ? "cold"
      : tier.tone === "neutral"
        ? "neutral"
        : "hot";

  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
        expiration.isExpired && "opacity-65"
      )}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-surface-muted">
        <Image
          src={deal.imageUrl}
          alt={`${deal.brand} — ${deal.title}`}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className={cn(
            "object-cover transition-transform duration-300 group-hover:scale-[1.03]",
            expiration.isExpired && "grayscale"
          )}
        />

        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          {expiration.isExpired ? (
            <Badge variant="expired">Expiré</Badge>
          ) : discount > 0 ? (
            <Badge variant="discount">-{discount}%</Badge>
          ) : (
            <span />
          )}

          <Badge
            variant={tierVariant}
            title={tier.label}
            aria-label={`Ressenti : ${tier.label}`}
          >
            {tier.emoji}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-muted">
            <span className="truncate">{deal.brand}</span>
            <span className="shrink-0">{getCategoryLabel(deal.category)}</span>
          </div>

          <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
            {deal.title}
          </h2>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-foreground">
              {formatPriceEur(deal.promoPriceCents)}
            </span>
            {deal.originalPriceCents > deal.promoPriceCents && (
              <span className="text-xs text-muted line-through">
                {formatPriceEur(deal.originalPriceCents)}
              </span>
            )}
          </div>

          {expiration.label && (
            <p className="flex items-center gap-1 text-xs text-muted">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{expiration.label}</span>
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
