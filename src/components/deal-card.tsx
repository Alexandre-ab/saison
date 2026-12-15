import Image from "next/image";
import Link from "next/link";
import { Tag } from "lucide-react";
import { ExpirationBadge } from "@/components/expiration-badge";
import { FavoriteButton } from "@/components/favorite-button";
import { TemperatureOrb } from "@/components/temperature-orb";
import { Badge } from "@/components/ui/badge";
import {
  calculateDiscountPercent,
  formatPriceEur,
  getCategoryLabel,
  getExpirationInfo,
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
  promoCode: string | null;
  imageUrl: string;
  expiresAt: Date | null;
  temperature: number;
}

interface DealCardProps {
  deal: DealCardItem;
  now: Date;
  isFavorited?: boolean;
  isAuthenticated?: boolean;
}

export function DealCard({
  deal,
  now,
  isFavorited = false,
  isAuthenticated = false,
}: DealCardProps) {
  const discount = calculateDiscountPercent(
    deal.originalPriceCents,
    deal.promoPriceCents
  );
  const expiration = getExpirationInfo(deal.expiresAt, now);

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-[0_8px_24px_rgba(30,26,22,0.06)]",
        expiration.isExpired && "opacity-60"
      )}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-surface-muted">
        <Link
          href={`/deals/${deal.id}`}
          aria-label={`Voir le deal ${deal.brand} ${deal.title}`}
          className="block h-full w-full"
        >
          <Image
            src={deal.imageUrl}
            alt={`${deal.brand} — ${deal.title}`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={cn(
              "object-cover transition-transform duration-300 group-hover:scale-[1.03]",
              expiration.isExpired && "grayscale"
            )}
          />
        </Link>

        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2 sm:inset-x-3 sm:top-3">
          {expiration.isExpired ? (
            <Badge variant="expired">Expiré</Badge>
          ) : discount > 0 ? (
            <Badge variant="discount">-{discount}%</Badge>
          ) : (
            <span />
          )}

          <TemperatureOrb score={deal.temperature} />
        </div>

        <FavoriteButton
          dealId={deal.id}
          initialFavorited={isFavorited}
          isAuthenticated={isAuthenticated}
          variant="icon"
          className="absolute bottom-2.5 right-2.5 z-10 sm:bottom-3 sm:right-3"
        />
      </div>

      <Link
        href={`/deals/${deal.id}`}
        className="flex flex-1 flex-col justify-between gap-2.5 p-3 sm:gap-3 sm:p-4"
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-wider text-muted sm:text-[11px]">
            <span className="truncate">{deal.brand}</span>
            <span className="hidden shrink-0 sm:inline">
              {getCategoryLabel(deal.category)}
            </span>
          </div>

          <h2 className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground sm:text-sm">
            {deal.title}
          </h2>
        </div>

        <div className="space-y-2 pt-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {formatPriceEur(deal.promoPriceCents)}
            </span>
            {deal.originalPriceCents > deal.promoPriceCents && (
              <span className="text-[11px] text-muted line-through sm:text-xs">
                {formatPriceEur(deal.originalPriceCents)}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <ExpirationBadge expiration={expiration} />

            {deal.promoCode && !expiration.isExpired && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-foreground">
                <Tag className="h-2.5 w-2.5" strokeWidth={2} />
                Code
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
