import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, User } from "lucide-react";
import { CommentsSection } from "@/components/comments-section";
import { CopyPromoCode } from "@/components/copy-promo-code";
import { DealCard } from "@/components/deal-card";
import { DeleteDealButton } from "@/components/delete-deal-button";
import { ExpirationBadge } from "@/components/expiration-badge";
import { FavoriteButton } from "@/components/favorite-button";
import { TemperatureOrb } from "@/components/temperature-orb";
import { VoteControls } from "@/components/vote-controls";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth-helpers";
import {
  calculateDiscountPercent,
  formatPriceEur,
  formatShortDate,
  getCategoryLabel,
  getExpirationInfo,
  getSafeExternalUrl,
  parseSizes,
} from "@/lib/deals";
import { getDealDetail } from "@/lib/deals-queries";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const currentUser = await getCurrentUser();
  const result = await getDealDetail(id, currentUser?.id);

  if (!result) {
    notFound();
  }

  const { deal, related, userVote, comments, isFavorited, favoriteIds, now } =
    result;
  const discount = calculateDiscountPercent(
    deal.originalPriceCents,
    deal.promoPriceCents
  );
  const savingsCents = Math.max(0, deal.originalPriceCents - deal.promoPriceCents);
  const expiration = getExpirationInfo(deal.expiresAt, now);
  const sizes = parseSizes(deal.sizes);
  const safeShopUrl = getSafeExternalUrl(deal.shopUrl);
  const isOwner = currentUser?.id === deal.author.id;

  return (
    <div className="space-y-10 sm:space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Retour aux deals
        </Link>

        <div className="flex items-center gap-2">
          <FavoriteButton
            dealId={deal.id}
            initialFavorited={isFavorited}
            isAuthenticated={Boolean(currentUser)}
            variant="pill"
          />
          {isOwner && <DeleteDealButton dealId={deal.id} redirectTo="/profile" />}
        </div>
      </div>

      <article className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
        {/* Grande photo produit */}
        <div className="lg:col-span-6">
          <div
            className={cn(
              "relative aspect-[3/4] w-full overflow-hidden rounded-3xl border border-border bg-surface-muted",
              expiration.isExpired && "opacity-75"
            )}
          >
            <Image
              src={deal.imageUrl}
              alt={`${deal.brand} — ${deal.title}`}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className={cn(
                "object-cover",
                expiration.isExpired && "grayscale"
              )}
            />

            <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
              {expiration.isExpired ? (
                <Badge variant="expired">Offre expirée</Badge>
              ) : discount > 0 ? (
                <Badge variant="discount">-{discount}%</Badge>
              ) : (
                <span />
              )}

              <TemperatureOrb score={deal.temperature} />
            </div>
          </div>
        </div>

        {/* Panneau infos & actions */}
        <div className="flex flex-col justify-between gap-6 lg:col-span-6">
          <div className="space-y-6 rounded-3xl border border-border bg-surface p-6 sm:p-8">
            {expiration.isExpired && (
              <div className="rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-xs font-medium text-muted">
                Cette offre est expirée — le prix ou le stock peut avoir changé chez le marchand.
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-wider text-muted">
                <span>{deal.brand}</span>
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/?category=${deal.category}`}
                    className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] hover:text-foreground"
                  >
                    {getCategoryLabel(deal.category)}
                  </Link>
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px]">
                    {deal.language.toUpperCase()}
                  </span>
                </div>
              </div>

              <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                {deal.title}
              </h1>
            </div>

            {/* Bloc prix comparateur + votes */}
            <div className="space-y-4 border-y border-border/80 py-5">
              <div className="space-y-1">
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    {formatPriceEur(deal.promoPriceCents)}
                  </span>
                  {deal.originalPriceCents > deal.promoPriceCents && (
                    <span className="text-base text-muted line-through">
                      {formatPriceEur(deal.originalPriceCents)}
                    </span>
                  )}
                </div>

                {savingsCents > 0 && !expiration.isExpired && (
                  <p className="text-xs font-medium text-hot">
                    Économie estimée : {formatPriceEur(savingsCents)} (-{discount}%)
                  </p>
                )}
              </div>

              <VoteControls
                dealId={deal.id}
                initialTemperature={deal.temperature}
                initialUserVote={userVote}
                isAuthenticated={Boolean(currentUser)}
                isExpired={expiration.isExpired}
              />
            </div>

            {/* Tailles disponibles */}
            {sizes.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted">
                  Tailles disponibles
                </p>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((size) => (
                    <span
                      key={size}
                      className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground"
                    >
                      {size}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Code promo */}
            {deal.promoCode && <CopyPromoCode code={deal.promoCode} />}

            {/* CTA principal boutique */}
            <div className="space-y-3 pt-1">
              {safeShopUrl && (
                <a
                  href={safeShopUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({
                      variant: expiration.isExpired ? "secondary" : "primary",
                      size: "md",
                    }),
                    "h-12 w-full text-sm font-semibold"
                  )}
                >
                  {expiration.isExpired
                    ? "Offre expirée — voir la boutique"
                    : "Voir le deal"}
                  <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                </a>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Partagé par{" "}
                  <strong className="font-medium text-foreground">
                    {deal.author.name}
                  </strong>{" "}
                  · {formatShortDate(deal.createdAt)}
                </span>

                <ExpirationBadge expiration={expiration} />
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Commentaires communautaires */}
      <CommentsSection
        dealId={deal.id}
        initialComments={comments}
        currentUserId={currentUser?.id ?? null}
      />

      {/* Autres deals à comparer */}
      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold tracking-tight">
            Autres deals à comparer
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
            {related.map((item) => (
              <DealCard
                key={item.id}
                deal={item}
                now={now}
                isFavorited={favoriteIds.has(item.id)}
                isAuthenticated={Boolean(currentUser)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
