import type { Metadata } from "next";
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
import { PriceHistoryCard, VerifiedPriceBadge } from "@/components/price-history-card";
import { ReferencePrice } from "@/components/reference-price";
import { ReportDealButton } from "@/components/report-deal-button";
import { ReputationBadge } from "@/components/reputation-badge";
import { TemperatureOrb } from "@/components/temperature-orb";
import { VoteControls } from "@/components/vote-controls";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getAdminUser } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth-helpers";
import { slugifyBrand } from "@/lib/brands";
import {
  formatPriceEur,
  formatShortDate,
  getCategoryLabel,
  getDealPricing,
  getExpirationInfo,
  getSafeExternalUrl,
  parseSizes,
} from "@/lib/deals";
import { getDealDetail, getDealForMetadata } from "@/lib/deals-queries";
import { getResizedImageSrc } from "@/lib/image-resize";
import {
  buildDealJsonLd,
  buildDealMetadataDescription,
  buildDealMetadataTitle,
  getSiteBaseUrl,
  resolveAbsoluteUrl,
  serializeJsonLd,
} from "@/lib/seo";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface DealPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: DealPageProps): Promise<Metadata> {
  const { id } = await params;
  const [deal, baseUrl] = await Promise.all([getDealForMetadata(id), getSiteBaseUrl()]);

  if (!deal) {
    return { title: "Offre introuvable — Saison", robots: { index: false, follow: false } };
  }
  // En attente / rejetée : aucun détail de l'offre dans les métadonnées
  if (deal.status !== "published") {
    return { title: "Offre indisponible — Saison", robots: { index: false, follow: false } };
  }

  const title = buildDealMetadataTitle(deal);
  const description = buildDealMetadataDescription(deal);
  const url = `${baseUrl}/deals/${deal.id}`;
  const imageUrl = resolveAbsoluteUrl(deal.imageUrl, baseUrl);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      type: "website",
      url,
      siteName: "Saison",
      locale: "fr_FR",
      images: [{ url: imageUrl, alt: `${deal.brand} — ${deal.title}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [imageUrl] },
  };
}

export default async function DealDetailPage({ params }: DealPageProps) {
  const { id } = await params;
  const [currentUser, adminUser] = await Promise.all([getCurrentUser(), getAdminUser()]);
  const result = await getDealDetail(id, currentUser?.id, Boolean(adminUser));

  if (!result) {
    notFound();
  }

  const {
    deal,
    authorReputation,
    related,
    priceHistory,
    userVote,
    userVotes,
    comments,
    nextCommentsCursor,
    totalCommentsCount,
    isFavorited,
    favoriteIds,
    now,
  } = result;
  const pricing = getDealPricing(deal);
  const expiration = getExpirationInfo(deal.expiresAt, now);
  const sizes = parseSizes(deal.sizes);
  const safeShopUrl = getSafeExternalUrl(deal.shopUrl);
  const isOwner = currentUser?.id === deal.author.id;
  const isPublished = deal.status === "published";
  const brandSlug = slugifyBrand(deal.brand);
  const jsonLd = isPublished ? buildDealJsonLd(deal, await getSiteBaseUrl(), now) : null;
  // Hors publication, /go/[id] renvoie 404 : l'admin vérifie directement chez le marchand
  const ctaHref = (src: string) => (isPublished ? `/go/${deal.id}?src=${src}` : safeShopUrl ?? "#");

  return (
    <div className="space-y-10 pb-24 sm:space-y-12 lg:pb-0">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full pr-2 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 sm:min-h-8"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Retour aux bons plans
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

      {!isPublished && (
        <p
          role="status"
          className="rounded-2xl border border-hot/30 bg-surface px-4 py-3 text-sm font-medium text-hot"
        >
          {deal.status === "pending"
            ? "Offre en attente de validation — visible uniquement par les administrateurs."
            : "Offre rejetée — visible uniquement par les administrateurs."}
        </p>
      )}

      <article className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
        {/* Grande photo produit */}
        <div className="lg:col-span-6">
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-3xl border border-border bg-surface-muted">
            <Image
              src={getResizedImageSrc(deal.imageUrl, 800)}
              alt={`${deal.brand} — ${deal.title}`}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className={cn(
                "object-cover",
                expiration.isExpired && "opacity-60 grayscale"
              )}
            />

            <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
              {expiration.isExpired ? (
                <Badge variant="expired">Offre expirée</Badge>
              ) : pricing.discountPercent > 0 ? (
                <Badge variant="discount">-{pricing.discountPercent}%</Badge>
              ) : (
                <span />
              )}

              <TemperatureOrb score={deal.temperature} />
            </div>
          </div>
        </div>

        {/* Panneau infos & actions */}
        <div className="lg:col-span-6">
          <div className="space-y-6 rounded-3xl border border-border bg-surface p-6 sm:p-8">
            {expiration.isExpired && (
              <div className="rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-xs font-medium text-foreground">
                Cette offre est expirée — le prix ou le stock peut avoir changé chez le marchand.
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-wider text-muted">
                {/* Une marque sans offre publiée n'a pas de page */}
                {isPublished && brandSlug ? (
                  <Link
                    href={`/marque/${brandSlug}`}
                    className="inline-flex min-h-11 min-w-0 items-center rounded-full pr-2 underline decoration-border underline-offset-4 transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 sm:min-h-8"
                  >
                    <span className="truncate">{deal.brand}</span>
                  </Link>
                ) : (
                  <span className="truncate">{deal.brand}</span>
                )}
                <div className="flex shrink-0 items-center gap-1.5">
                  <Link
                    href={`/?category=${deal.category}`}
                    className="inline-flex min-h-8 items-center rounded-full bg-surface-muted px-3 text-[11px] font-medium text-foreground transition-colors hover:bg-border/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
                  >
                    {getCategoryLabel(deal.category)}
                  </Link>
                  <span className="rounded-full bg-surface-muted px-2 py-1 text-[10px] font-semibold text-muted">
                    {deal.language.toUpperCase()}
                  </span>
                </div>
              </div>

              <h1 className="break-words text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                {deal.title}
              </h1>
            </div>

            {/* Bloc prix comparateur + votes */}
            <div className="space-y-4 border-y border-border/80 py-5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    {formatPriceEur(deal.promoPriceCents)}
                  </p>
                  {priceHistory.status === "verified" && !expiration.isExpired && (
                    <VerifiedPriceBadge />
                  )}
                </div>

                {pricing.savingsCents > 0 && (
                  <p className="text-xs text-muted">
                    {pricing.referenceLabel} :{" "}
                    <span className="text-sm line-through">
                      {formatPriceEur(pricing.referencePriceCents)}
                    </span>
                  </p>
                )}

                {pricing.savingsCents > 0 && !expiration.isExpired && (
                  <p className="text-xs font-medium text-hot">
                    Économie estimée : {formatPriceEur(pricing.savingsCents)} (-
                    {pricing.discountPercent}%)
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

            <PriceHistoryCard history={priceHistory} />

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
                <div className="space-y-2">
                  <a
                    href={ctaHref("detail")}
                    target="_blank"
                    rel="sponsored noopener noreferrer"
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
                    <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                  <p className="text-center text-[11px] text-muted">
                    Lien affilié · Saison peut percevoir une commission sans surcoût.{" "}
                    <Link
                      href="/transparence"
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      En savoir plus
                    </Link>
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-muted">
                <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5">
                  <User className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Partagé par
                  <strong className="min-w-0 break-words font-medium text-foreground">
                    {deal.author.name}
                  </strong>
                  <ReputationBadge level={authorReputation.level} />
                  <span>· {formatShortDate(deal.createdAt)}</span>
                </span>

                <ExpirationBadge expiration={expiration} />
              </div>

              {isPublished && !isOwner && (
                <ReportDealButton
                  dealId={deal.id}
                  isAuthenticated={Boolean(currentUser)}
                  isExpired={expiration.isExpired}
                />
              )}
            </div>
          </div>
        </div>
      </article>

      {/* Commentaires communautaires */}
      <CommentsSection
        dealId={deal.id}
        initialComments={comments}
        initialNextCursor={nextCommentsCursor}
        initialTotalCount={totalCommentsCount}
        currentUserId={currentUser?.id ?? null}
      />

      {/* Autres bons plans à comparer */}
      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold tracking-tight">
            Autres bons plans à comparer
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
            {related.map((item) => (
              <DealCard
                key={item.id}
                deal={item}
                now={now}
                headingLevel="h3"
                isFavorited={favoriteIds.has(item.id)}
                isAuthenticated={Boolean(currentUser)}
                initialUserVote={userVotes.get(item.id) ?? null}
                callbackUrl={`/deals/${deal.id}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* Barre CTA collante en bas sur mobile */}
      {safeShopUrl && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-bold tracking-tight text-foreground">
                  {formatPriceEur(deal.promoPriceCents)}
                </span>
                <ReferencePrice pricing={pricing} className="text-xs" />
              </div>
              {pricing.discountPercent > 0 && !expiration.isExpired && (
                <p className="text-[11px] font-medium text-hot">-{pricing.discountPercent}%</p>
              )}
            </div>

            <a
              href={ctaHref("mobile-cta")}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className={cn(
                buttonVariants({
                  variant: expiration.isExpired ? "secondary" : "primary",
                  size: "md",
                }),
                "h-11 shrink-0 px-5 text-sm font-semibold"
              )}
            >
              {expiration.isExpired ? "Voir la boutique" : "Voir le deal"}
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
