import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { type DealCardItem } from "@/components/deal-card";
import { ExpirationBadge } from "@/components/expiration-badge";
import { FavoriteButton } from "@/components/favorite-button";
import { InlinePromoCopy } from "@/components/inline-promo-copy";
import { InlineVoteControls } from "@/components/inline-vote-controls";
import { ReferencePrice } from "@/components/reference-price";
import { Badge } from "@/components/ui/badge";
import {
  formatPriceEur,
  getCategoryLabel,
  getDealPricing,
  getExpirationInfo,
  getMerchantDisplayName,
  getSafeExternalUrl,
  parseSizes,
} from "@/lib/deals";
import { type VoteValue } from "@/lib/vote-schemas";
import { getResizedImageSrc } from "@/lib/image-resize";
import { cn } from "@/lib/utils";

const MAX_SIZES = 5;

interface DealListRowProps {
  deal: DealCardItem;
  now: Date;
  isFavorited: boolean;
  isAuthenticated: boolean;
  initialUserVote: VoteValue | null;
  callbackUrl?: string;
  onTemperatureChange?: (dealId: string, temperature: number) => void;
}

export function DealListRow({
  deal,
  now,
  isFavorited,
  isAuthenticated,
  initialUserVote,
  callbackUrl,
  onTemperatureChange,
}: DealListRowProps) {
  const pricing = getDealPricing(deal);
  const expiration = getExpirationInfo(deal.expiresAt, now);
  const merchant = getMerchantDisplayName(deal.shopUrl);
  const safeShopUrl = getSafeExternalUrl(deal.shopUrl);
  const sizes = deal.sizes ? parseSizes(deal.sizes) : [];
  const comments = deal.commentsCount;
  const dealHref = `/deals/${deal.id}`;

  return (
    <article className="flex gap-3 rounded-2xl border border-border bg-surface p-2.5 transition-colors duration-150 hover:border-foreground/20 sm:gap-4 sm:p-3">
      <Link
        href={dealHref}
        tabIndex={-1}
        aria-hidden="true"
        className="relative aspect-square w-24 shrink-0 self-start overflow-hidden rounded-xl bg-surface-muted sm:w-32"
      >
        <Image
          src={getResizedImageSrc(deal.imageUrl, 480)}
          alt=""
          fill
          sizes="(max-width: 640px) 96px, 128px"
          className={cn("object-cover", expiration.isExpired && "opacity-55 grayscale")}
        />
        {(expiration.isExpired || pricing.discountPercent > 0) && (
          <Badge
            variant={expiration.isExpired ? "expired" : "discount"}
            className="absolute left-1.5 top-1.5 px-2 text-[11px]"
          >
            {expiration.isExpired ? "Expiré" : `-${pricing.discountPercent}%`}
          </Badge>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:justify-between sm:gap-4">
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-[10px] font-medium uppercase tracking-wider text-muted sm:text-[11px]">
            {deal.brand}
            {merchant && <span className="normal-case tracking-normal"> · {merchant}</span>}
            <span> · {getCategoryLabel(deal.category)}</span>
          </p>

          <h3 className="line-clamp-2 break-words text-sm font-semibold leading-snug text-foreground sm:text-[15px]">
            <Link
              href={dealHref}
              className="rounded-sm hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
            >
              {deal.title}
            </Link>
          </h3>

          {sizes.length > 0 && (
            <ul aria-label="Tailles disponibles" className="hidden flex-wrap gap-1 sm:flex">
              {sizes.slice(0, MAX_SIZES).map((size) => (
                <li
                  key={size}
                  className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-foreground"
                >
                  {size}
                </li>
              ))}
              {sizes.length > MAX_SIZES && (
                <li className="px-1 py-0.5 text-[11px] text-muted">
                  +{sizes.length - MAX_SIZES}
                </li>
              )}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <ExpirationBadge expiration={expiration} />
            <span
              className="inline-flex items-center gap-1 text-[11px] text-muted sm:text-xs"
              aria-label={`${comments} commentaire${comments > 1 ? "s" : ""}`}
            >
              <MessageCircle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span aria-hidden="true">{comments}</span>
            </span>
            {deal.promoCode && !expiration.isExpired && (
              <InlinePromoCopy code={deal.promoCode} />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:w-52 sm:shrink-0 sm:flex-col sm:items-end sm:justify-start">
          <div className="sm:text-right">
            <p className="text-lg font-bold leading-tight tracking-tight text-foreground sm:text-xl">
              {formatPriceEur(deal.promoPriceCents)}
            </p>
            {pricing.savingsCents > 0 && (
              <p className="text-[11px] text-muted sm:text-xs">
                <ReferencePrice pricing={pricing} />
                <span className="ml-1.5 font-medium text-hot">
                  −{formatPriceEur(pricing.savingsCents)}
                </span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <InlineVoteControls
              dealId={deal.id}
              initialTemperature={deal.temperature}
              initialUserVote={initialUserVote}
              isAuthenticated={isAuthenticated}
              isExpired={expiration.isExpired}
              variant="row"
              callbackUrl={callbackUrl}
              onTemperatureChange={onTemperatureChange}
            />
            <FavoriteButton
              dealId={deal.id}
              initialFavorited={isFavorited}
              isAuthenticated={isAuthenticated}
              variant="icon"
            />
          </div>

          {safeShopUrl && (
            <a
              href={`/go/${deal.id}?src=feed-list`}
              target="_blank"
              rel="sponsored noopener noreferrer"
              aria-label={`Voir le deal ${deal.title} chez le marchand (nouvel onglet)`}
              className="inline-flex h-11 w-full items-center justify-center gap-1 rounded-full bg-foreground px-4 text-xs font-semibold text-surface transition-[background-color,transform] duration-150 ease-out hover:bg-foreground/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transform-none sm:h-9 sm:w-auto"
            >
              Voir le deal
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
