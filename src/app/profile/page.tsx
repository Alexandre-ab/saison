import Link from "next/link";
import { BadgeCheck, Bell, Bookmark, Plus, Sparkles } from "lucide-react";
import { DealCard } from "@/components/deal-card";
import { DeleteDealButton } from "@/components/delete-deal-button";
import { EmailVerificationBanner } from "@/components/email-verification-banner";
import { ProfileSizesEditor } from "@/components/profile-sizes-editor";
import { ReputationBadge } from "@/components/reputation-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ALERTS_PATH } from "@/lib/alerts";
import { isEmailVerified, requireUserForPage } from "@/lib/auth-helpers";
import { getUserProfileData, getUserSizes } from "@/lib/deals-queries";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const user = await requireUserForPage("/profile");
  const params = await searchParams;
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const activeTab = rawTab === "favorites" ? "favorites" : "posted";

  const [{ postedDeals, favoriteDeals, favoriteIds, userVotes, reputation, now }, sizes, emailVerified] =
    await Promise.all([
      getUserProfileData(user.id),
      getUserSizes(user.id),
      isEmailVerified(user.id),
    ]);

  const initial = user.name.charAt(0).toUpperCase();

  return (
    <div className="space-y-8">
      {/* Carte profil */}
      <section className="flex flex-col justify-between gap-5 rounded-3xl border border-border bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xl font-bold text-foreground">
            {initial}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="min-w-0 truncate text-2xl font-bold tracking-tight">{user.name}</h1>
              <ReputationBadge level={reputation.level} />
            </div>
            <p className="truncate text-sm text-muted">{user.email}</p>
            {emailVerified && (
              <Badge variant="subtle" className="mt-2 gap-1">
                <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                E-mail vérifié
              </Badge>
            )}
          </div>
        </div>

        <Link
          href="/deals/new"
          className={cn(
            buttonVariants({ variant: "primary", size: "md" }),
            "self-start sm:self-auto"
          )}
        >
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Publier un bon plan
        </Link>
      </section>

      {!emailVerified && <EmailVerificationBanner />}

      <ProfileSizesEditor initialSizes={sizes} />

      {/* Onglets Bons plans publiés / Favoris */}
      <nav aria-label="Sections du profil" className="flex flex-wrap items-center gap-2">
        <Link
          href="/profile?tab=posted"
          aria-current={activeTab === "posted" ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-9",
            activeTab === "posted"
              ? "border-foreground bg-foreground text-surface"
              : "border-input-border bg-surface text-muted hover:text-foreground"
          )}
        >
          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Mes bons plans</span>
          <span className="rounded-full bg-current/15 px-1.5 py-0.5 text-[11px] leading-none">
            {postedDeals.length}
          </span>
        </Link>

        <Link
          href="/profile?tab=favorites"
          aria-current={activeTab === "favorites" ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-9",
            activeTab === "favorites"
              ? "border-foreground bg-foreground text-surface"
              : "border-input-border bg-surface text-muted hover:text-foreground"
          )}
        >
          <Bookmark className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Mes favoris</span>
          <span className="rounded-full bg-current/15 px-1.5 py-0.5 text-[11px] leading-none">
            {favoriteDeals.length}
          </span>
        </Link>

        <Link
          href={ALERTS_PATH}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-input-border bg-surface px-4 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-9"
        >
          <Bell className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Mes alertes
        </Link>
      </nav>

      {/* Contenu */}
      {activeTab === "posted" ? (
        postedDeals.length === 0 ? (
          <div className="rounded-3xl border border-border bg-surface p-10 text-center">
            <p className="text-sm text-muted">
              Tu n&apos;as pas encore publié de bon plan.
            </p>
            <Link
              href="/deals/new"
              className={cn(buttonVariants({ variant: "primary", size: "sm" }), "mt-4")}
            >
              Partager mon premier bon plan
            </Link>
          </div>
        ) : (
          <section className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {postedDeals.map((deal) => (
              <div key={deal.id} className="flex flex-col gap-2">
                <DealCard
                  deal={deal}
                  now={now}
                  isFavorited={favoriteIds.has(deal.id)}
                  isAuthenticated
                  initialUserVote={userVotes.get(deal.id) ?? null}
                />
                <div className="flex justify-end">
                  <DeleteDealButton dealId={deal.id} compact />
                </div>
              </div>
            ))}
          </section>
        )
      ) : favoriteDeals.length === 0 ? (
        <div className="rounded-3xl border border-border bg-surface p-10 text-center">
          <p className="text-sm text-muted">
            Aucun favori enregistré pour l&apos;instant. Clique sur l&apos;icône
            signet d&apos;une offre pour la garder de côté.
          </p>
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-4")}
          >
            Explorer les bons plans
          </Link>
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {favoriteDeals.map((deal) => (
            <DealCard
              key={deal.id}
              deal={deal}
              now={now}
              isFavorited
              isAuthenticated
              initialUserVote={userVotes.get(deal.id) ?? null}
            />
          ))}
        </section>
      )}
    </div>
  );
}
