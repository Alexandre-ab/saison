import { alertSelect, type AlertItem } from "@/lib/alerts";
import { findCommentThreads, toCommentItem } from "@/lib/comment-db";
import type { CommentsPage } from "@/lib/comment-schemas";
import {
  buildPriceProductKey,
  evaluatePriceHistory,
  getPriceHistoryStart,
  MAX_PRICE_POINTS_READ,
} from "@/lib/price-history";
import { getPrisma } from "@/lib/prisma";
import { getReputation, getUsersReputationMap } from "@/lib/reputation";
import { SIZES_BY_CATEGORY } from "@/lib/deals";
import { FEED_PAGE_SIZE, hasActiveFeedFilters, type FeedFilters } from "@/lib/feed-filters";
import { buildDealBaseWhere, dealCardSelect, queryFeedDealsPage } from "@/lib/feed-sql";
import { parseUserSizes, resolveEffectiveUserSizes } from "@/lib/user-sizes";
import { type VoteValue } from "@/lib/vote-schemas";

/** Offres et favoris affichés au plus dans le profil, les plus récents d'abord. */
const PROFILE_DEALS_MAX = 100;

/** Favoris de l'utilisateur, limités à `dealIds` si fourni. */
export async function getUserFavoriteIds(
  userId?: string,
  dealIds?: string[]
): Promise<Set<string>> {
  if (!userId || dealIds?.length === 0) return new Set();
  const prisma = await getPrisma();
  const rows = await prisma.favorite.findMany({
    where: { userId, ...(dealIds ? { dealId: { in: dealIds } } : {}) },
    select: { dealId: true },
  });
  return new Set(rows.map((row) => row.dealId));
}

/** Votes de l'utilisateur, limités à `dealIds` si fourni. */
export async function getUserVotesMap(
  userId?: string,
  dealIds?: string[]
): Promise<Map<string, VoteValue>> {
  if (!userId || dealIds?.length === 0) return new Map();
  const prisma = await getPrisma();
  const rows = await prisma.vote.findMany({
    where: { userId, ...(dealIds ? { dealId: { in: dealIds } } : {}) },
    select: { dealId: true, value: true },
  });
  const map = new Map<string, VoteValue>();
  for (const row of rows) {
    if (row.value === 1 || row.value === -1) {
      map.set(row.dealId, row.value);
    }
  }
  return map;
}

/** Tailles enregistrées dans le profil, vide si l'utilisateur n'est pas connecté. */
export async function getUserSizes(userId?: string): Promise<string[]> {
  if (!userId) return [];
  const prisma = await getPrisma();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sizes: true } });
  return user ? parseUserSizes(user.sizes) : [];
}

/** Alertes du membre, de la plus récente à la plus ancienne. */
export async function getUserAlerts(userId: string): Promise<AlertItem[]> {
  const prisma = await getPrisma();
  return prisma.alert.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: alertSelect,
  });
}

export async function getHomeFeedDeals(
  filters: FeedFilters,
  currentUserId?: string
) {
  const now = new Date();
  const [prisma, userSizes] = await Promise.all([getPrisma(), getUserSizes(currentUserId)]);
  const mySizes = resolveEffectiveUserSizes({
    userSizes,
    explicitSize: filters.size,
    disableMySizes: filters.mySizes === false,
  });
  const baseWhere = buildDealBaseWhere(filters, mySizes);
  const [page, totalCount, topDeals, brandRows] = await Promise.all([
    queryFeedDealsPage(prisma, filters, { cursor: null, limit: FEED_PAGE_SIZE, now, mySizes }),
    prisma.deal.count({ where: baseWhere }),
    hasActiveFeedFilters(filters)
      ? []
      : prisma.deal.findMany({
          where: { AND: [baseWhere, { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }] },
          orderBy: [{ hotScore: "desc" }, { createdAt: "desc" }, { id: "desc" }],
          take: 4,
          select: dealCardSelect,
        }),
    prisma.deal.groupBy({
      by: ["brand"],
      where: {
        status: "published",
        ...(filters.category ? { category: filters.category } : {}),
      },
      orderBy: { brand: "asc" },
      take: 200,
    }),
  ]);

  const dealIds = Array.from(new Set([...page.deals, ...topDeals].map((deal) => deal.id)));
  const [favoriteIds, userVotes] = await Promise.all([
    getUserFavoriteIds(currentUserId, dealIds),
    getUserVotesMap(currentUserId, dealIds),
  ]);

  const availableBrands = brandRows
    .map((row) => row.brand)
    .sort((a, b) => a.localeCompare(b, "fr"));

  const availableSizes: string[] = filters.category
    ? [...SIZES_BY_CATEGORY[filters.category]]
    : Array.from(
        new Set([
          ...SIZES_BY_CATEGORY.streetwear,
          ...SIZES_BY_CATEGORY.sneakers,
          ...SIZES_BY_CATEGORY.accessoires,
        ])
      );

  return {
    deals: page.deals,
    nextCursor: page.nextCursor,
    totalCount,
    topDeals,
    availableBrands,
    availableSizes,
    userSizes,
    mySizes,
    favoriteIds,
    userVotes,
    now,
  };
}

/** Marques ayant au moins une offre publiée, pour `/marque/[slug]` et le sitemap. */
export async function getPublishedBrands(): Promise<string[]> {
  const prisma = await getPrisma();
  const rows = await prisma.deal.groupBy({
    by: ["brand"],
    where: { status: "published" },
    orderBy: { brand: "asc" },
    take: 500,
  });
  return rows.map((row) => row.brand);
}

/** Première page des offres d'une marque, toutes tailles confondues. */
export async function getBrandFeedDeals(brand: string, currentUserId?: string) {
  const now = new Date();
  const prisma = await getPrisma();
  const filters: FeedFilters = { sort: "hot", view: "grid", page: 1, brand };
  const [page, totalCount] = await Promise.all([
    queryFeedDealsPage(prisma, filters, { now }),
    prisma.deal.count({ where: buildDealBaseWhere(filters) }),
  ]);

  const dealIds = page.deals.map((deal) => deal.id);
  const [favoriteIds, userVotes] = await Promise.all([
    getUserFavoriteIds(currentUserId, dealIds),
    getUserVotesMap(currentUserId, dealIds),
  ]);
  return { ...page, totalCount, favoriteIds, userVotes, now };
}

/** Champs nécessaires aux métadonnées SEO, sans les commentaires ni les offres similaires. */
export async function getDealForMetadata(id: string) {
  const prisma = await getPrisma();
  return prisma.deal.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      brand: true,
      category: true,
      originalPriceCents: true,
      promoPriceCents: true,
      lowestPrice30dCents: true,
      promoCode: true,
      imageUrl: true,
      expiresAt: true,
      status: true,
      shopUrl: true,
    },
  });
}

/** Page de commentaires principaux, réponses et réputation des auteurs comprises. */
export async function getCommentsPage(dealId: string, cursor?: string): Promise<CommentsPage> {
  const prisma = await getPrisma();
  const { threads, authorIds, nextCursor } = await findCommentThreads(prisma, dealId, cursor);
  const reputations = await getUsersReputationMap(prisma, authorIds);
  return { comments: threads.map((thread) => toCommentItem(thread, reputations)), nextCursor };
}

export async function getDealDetail(
  id: string,
  currentUserId?: string,
  isAdmin = false
) {
  const now = new Date();
  const prisma = await getPrisma();
  const deal = await prisma.deal.findUnique({
    where: { id },
    select: {
      ...dealCardSelect,
      shopUrl: true,
      externalId: true,
      status: true,
      source: true,
      author: {
        select: { id: true, name: true },
      },
    },
  });

  // Offres en attente / rejetées : visibles uniquement par un admin
  if (!deal || (deal.status !== "published" && !isAdmin)) return null;

  const productKey = buildPriceProductKey(deal);
  const [relatedRaw, commentThreads, pricePoints] = await Promise.all([
    prisma.deal.findMany({
      where: {
        id: { not: deal.id },
        status: "published",
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: [{ temperature: "desc" }, { createdAt: "desc" }],
      take: 8,
      select: dealCardSelect,
    }),
    findCommentThreads(prisma, deal.id),
    productKey
      ? prisma.pricePoint.findMany({
          where: { productKey, recordedAt: { gte: getPriceHistoryStart(now) } },
          // Les plus récents d'abord : la limite ne doit jamais écarter le dernier relevé
          orderBy: { recordedAt: "desc" },
          take: MAX_PRICE_POINTS_READ,
          select: { priceCents: true, recordedAt: true },
        })
      : [],
  ]);

  const sameCategory = relatedRaw.filter((d) => d.category === deal.category);
  const others = relatedRaw.filter((d) => d.category !== deal.category);
  const related = [...sameCategory, ...others].slice(0, 4);

  const dealIds = [deal.id, ...related.map((item) => item.id)];
  const [favoriteIds, userVotes, reputations] = await Promise.all([
    getUserFavoriteIds(currentUserId, dealIds),
    getUserVotesMap(currentUserId, dealIds),
    // Auteur de l'offre, des commentaires et des réponses : une seule lecture pour toute la page
    getUsersReputationMap(prisma, [deal.author.id, ...commentThreads.authorIds]),
  ]);

  return {
    deal,
    authorReputation: reputations.get(deal.author.id) ?? getReputation(0),
    related,
    priceHistory: evaluatePriceHistory(deal.promoPriceCents, pricePoints, now),
    userVote: userVotes.get(deal.id) ?? null,
    userVotes,
    comments: commentThreads.threads.map((thread) => toCommentItem(thread, reputations)),
    // La suite n'est servie que pour les offres publiées (`GET /api/deals/[id]/comments`)
    nextCommentsCursor: deal.status === "published" ? commentThreads.nextCursor : null,
    // Commentaires principaux et réponses
    totalCommentsCount: deal.commentsCount,
    isFavorited: favoriteIds.has(deal.id),
    favoriteIds,
    now,
  };
}

export async function getUserProfileData(userId: string) {
  const now = new Date();
  const prisma = await getPrisma();
  const [postedDeals, favoriteRows, userVotes, reputations] = await Promise.all([
    prisma.deal.findMany({
      where: { authorId: userId, status: "published" },
      orderBy: { createdAt: "desc" },
      take: PROFILE_DEALS_MAX,
      select: dealCardSelect,
    }),
    prisma.favorite.findMany({
      where: { userId, deal: { status: "published" } },
      orderBy: { createdAt: "desc" },
      take: PROFILE_DEALS_MAX,
      select: { deal: { select: dealCardSelect } },
    }),
    getUserVotesMap(userId),
    getUsersReputationMap(prisma, [userId]),
  ]);

  const favoriteDeals = favoriteRows.map((row) => row.deal);
  const favoriteIds = new Set(favoriteDeals.map((deal) => deal.id));

  return {
    postedDeals,
    favoriteDeals,
    favoriteIds,
    userVotes,
    reputation: reputations.get(userId) ?? getReputation(0),
    now,
  };
}
