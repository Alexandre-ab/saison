import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { ExpirationBadge } from "@/components/expiration-badge";
import { FavoriteButton } from "@/components/favorite-button";
import { InlinePromoCopy } from "@/components/inline-promo-copy";
import { InlineVoteControls } from "@/components/inline-vote-controls";
import { TemperatureOrb } from "@/components/temperature-orb";
import { Badge } from "@/components/ui/badge";
import {
  calculateDiscountPercent,
  formatPriceEur,
  getCategoryLabel,
  getExpirationInfo,
  getMerchantDisplayName,
  getSafeExternalUrl,
} from "@/lib/deals";
import { type VoteValue } from "@/lib/vote-schemas";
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
  shopUrl: string;
  imageUrl: string;
  expiresAt: Date | null;
  temperature: number;
  sizes?: string;
  _count?: { comments: number };
}

interface DealCardProps {
  deal: DealCardItem;
  now: Date;
  isFavorited?: boolean;
  isAuthenticated?: boolean;
  initialUserVote?: VoteValue | null;
  headingLevel?: "h2" | "h3";
  callbackUrl?: string;
  onTemperatureChange?: (dealId: string, temperature: number) => void;
}

export function DealCard({
  deal,
  now,
  isFavorited = false,
  isAuthenticated = false,
  initialUserVote = null,
  headingLevel = "h2",
  callbackUrl,
  onTemperatureChange,
}: DealCardProps) {
  const discount = calculateDiscountPercent(
    deal.originalPriceCents,
    deal.promoPriceCents
  );
  const expiration = getExpirationInfo(deal.expiresAt, now);
  const merchant = getMerchantDisplayName(deal.shopUrl);
  const safeShopUrl = getSafeExternalUrl(deal.shopUrl);
  const comments = deal._count?.comments ?? 0;
  const dealHref = `/deals/${deal.id}`;
  const Heading = headingLevel;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-[transform,box-shadow,border-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-[0_8px_24px_rgba(30,26,22,0.06)] motion-reduce:transform-none">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-surface-muted">
        {/* Doublon du lien titre : retiré de l'ordre de tabulation */}
        <Link href={dealHref} tabIndex={-1} aria-hidden="true" className="absolute inset-0">
          <Image
            src={deal.imageUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={cn(
              "object-cover transition-transform duration-250 ease-out group-hover:scale-[1.03] motion-reduce:transform-none",
              expiration.isExpired && "opacity-55 grayscale"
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
          {/* Seul médaillon de la carte : mis à jour après un vote via router.refresh() ou onTemperatureChange */}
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

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3 sm:gap-3 sm:p-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-wider text-muted sm:text-[11px]">
            <span className="truncate">
              {deal.brand}
              {merchant && <span className="normal-case tracking-normal"> · {merchant}</span>}
            </span>
            <span className="hidden shrink-0 sm:inline">
              {getCategoryLabel(deal.category)}
            </span>
          </div>

          <Heading className="line-clamp-2 break-words text-[13px] font-semibold leading-snug text-foreground sm:text-sm">
            <Link
              href={dealHref}
              className="rounded-sm hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
            >
              {deal.title}
            </Link>
          </Heading>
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

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <ExpirationBadge expiration={expiration} />
            <span
              className="inline-flex items-center gap-1 text-[11px] text-muted sm:text-xs"
              aria-label={`${comments} commentaire${comments > 1 ? "s" : ""}`}
            >
              <MessageCircle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span aria-hidden="true">{comments}</span>
            </span>
          </div>

          {deal.promoCode && !expiration.isExpired && (
            <InlinePromoCopy code={deal.promoCode} />
          )}

          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
            <InlineVoteControls
              dealId={deal.id}
              initialTemperature={deal.temperature}
              initialUserVote={initialUserVote}
              isAuthenticated={isAuthenticated}
              isExpired={expiration.isExpired}
              variant="compact"
              showOrb={false}
              callbackUrl={callbackUrl}
              onTemperatureChange={onTemperatureChange}
            />
            {safeShopUrl && (
              <a
                href={`/go/${deal.id}?src=feed-grid`}
                target="_blank"
                rel="sponsored noopener noreferrer"
                aria-label={`Voir le deal ${deal.title} chez le marchand (nouvel onglet)`}
                className="relative inline-flex h-9 items-center gap-0.5 rounded-full px-2 text-xs font-semibold text-foreground transition-colors duration-150 after:absolute after:-inset-y-1 after:inset-x-0 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-8 sm:after:inset-y-0"
              >
                Voir
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
