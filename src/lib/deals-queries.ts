import { getPrisma } from "@/lib/prisma";
import { SIZES_BY_CATEGORY } from "@/lib/deals";
import {
  filterFeedDeals,
  sortFeedDeals,
  type FeedFilters,
} from "@/lib/feed-filters";
import { type VoteValue } from "@/lib/vote-schemas";

const dealCardSelect = {
  id: true,
  title: true,
  brand: true,
  category: true,
  language: true,
  sizes: true,
  originalPriceCents: true,
  promoPriceCents: true,
  promoCode: true,
  imageUrl: true,
  expiresAt: true,
  temperature: true,
  createdAt: true,
} as const;

export async function getUserFavoriteIds(userId?: string): Promise<Set<string>> {
  if (!userId) return new Set();
  const prisma = await getPrisma();
  const rows = await prisma.favorite.findMany({
    where: { userId },
    select: { dealId: true },
  });
  return new Set(rows.map((row) => row.dealId));
}

export async function getHomeFeedDeals(
  filters: FeedFilters,
  currentUserId?: string
) {
  const now = new Date();
  const prisma = await getPrisma();
  const [allDeals, favoriteIds] = await Promise.all([
    prisma.deal.findMany({
      where: { status: "published" },
      select: dealCardSelect,
      orderBy: { createdAt: "desc" },
    }),
    getUserFavoriteIds(currentUserId),
  ]);

  const brandPool = filters.category
    ? allDeals.filter((d) => d.category === filters.category)
    : allDeals;

  const availableBrands = Array.from(
    new Set(brandPool.map((deal) => deal.brand))
  ).sort((a, b) => a.localeCompare(b, "fr"));

  const availableSizes: string[] = filters.category
    ? [...SIZES_BY_CATEGORY[filters.category]]
    : Array.from(
        new Set([
          ...SIZES_BY_CATEGORY.streetwear,
          ...SIZES_BY_CATEGORY.sneakers,
          ...SIZES_BY_CATEGORY.accessoires,
        ])
      );

  const filtered = filterFeedDeals(allDeals, filters);
  const deals = sortFeedDeals(filtered, filters.sort, now);

  return { deals, availableBrands, availableSizes, favoriteIds, now };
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

  const [relatedRaw, existingVote, rawComments, favoriteIds] = await Promise.all([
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
    currentUserId
      ? prisma.vote.findUnique({
          where: { userId_dealId: { userId: currentUserId, dealId: deal.id } },
          select: { value: true },
        })
      : Promise.resolve(null),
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
  ]);

  const userVote: VoteValue | null =
    existingVote?.value === 1 || existingVote?.value === -1
      ? existingVote.value
      : null;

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
    comments,
    isFavorited: favoriteIds.has(deal.id),
    favoriteIds,
    now,
  };
}

export async function getUserProfileData(userId: string) {
  const now = new Date();
  const prisma = await getPrisma();
  const [postedDeals, favoriteRows] = await Promise.all([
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
  ]);

  const favoriteDeals = favoriteRows.map((row) => row.deal);
  const favoriteIds = new Set(favoriteDeals.map((deal) => deal.id));

  return { postedDeals, favoriteDeals, favoriteIds, now };
}
