import { getPrisma } from "@/lib/prisma";
import { SIZES_BY_CATEGORY } from "@/lib/deals";
import { FEED_PAGE_SIZE, hasActiveFeedFilters, type FeedFilters } from "@/lib/feed-filters";
import { buildDealBaseWhere, dealCardSelect, queryFeedDealsPage } from "@/lib/feed-sql";
import { type VoteValue } from "@/lib/vote-schemas";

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

export async function getHomeFeedDeals(
  filters: FeedFilters,
  currentUserId?: string
) {
  const now = new Date();
  const prisma = await getPrisma();
  const [page, totalCount, topDeals, brandRows] = await Promise.all([
    queryFeedDealsPage(prisma, filters, { cursor: null, limit: FEED_PAGE_SIZE, now }),
    prisma.deal.count({ where: buildDealBaseWhere(filters) }),
    hasActiveFeedFilters(filters)
      ? []
      : prisma.deal.findMany({
          where: {
            status: "published",
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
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
    favoriteIds,
    userVotes,
    now,
  };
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
      promoCode: true,
      imageUrl: true,
      expiresAt: true,
      status: true,
      shopUrl: true,
    },
  });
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
      status: true,
      source: true,
      author: {
        select: { id: true, name: true },
      },
    },
  });

  // Offres en attente / rejetées : visibles uniquement par un admin
  if (!deal || (deal.status !== "published" && !isAdmin)) return null;

  const [relatedRaw, rawComments, favoriteIds, userVotes] = await Promise.all([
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
    prisma.comment.findMany({
      where: { dealId: deal.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        body: true,
        createdAt: true,
        user: { select: { id: true, name: true } },
      },
    }),
    getUserFavoriteIds(currentUserId),
    getUserVotesMap(currentUserId),
  ]);

  const userVote: VoteValue | null = userVotes.get(deal.id) ?? null;

  const comments = rawComments.map((item) => ({
    id: item.id,
    body: item.body,
    createdAt: item.createdAt.toISOString(),
    author: item.user,
  }));

  const sameCategory = relatedRaw.filter((d) => d.category === deal.category);
  const others = relatedRaw.filter((d) => d.category !== deal.category);
  const related = [...sameCategory, ...others].slice(0, 4);

  return {
    deal,
    related,
    userVote,
    userVotes,
    comments,
    isFavorited: favoriteIds.has(deal.id),
    favoriteIds,
    now,
  };
}

export async function getUserProfileData(userId: string) {
  const now = new Date();
  const prisma = await getPrisma();
  const [postedDeals, favoriteRows, userVotes] = await Promise.all([
    prisma.deal.findMany({
      where: { authorId: userId, status: "published" },
      orderBy: { createdAt: "desc" },
      select: dealCardSelect,
    }),
    prisma.favorite.findMany({
      where: { userId, deal: { status: "published" } },
      orderBy: { createdAt: "desc" },
      select: { deal: { select: dealCardSelect } },
    }),
    getUserVotesMap(userId),
  ]);

  const favoriteDeals = favoriteRows.map((row) => row.deal);
  const favoriteIds = new Set(favoriteDeals.map((deal) => deal.id));

  return { postedDeals, favoriteDeals, favoriteIds, userVotes, now };
}
