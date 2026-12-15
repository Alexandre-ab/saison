import { prisma } from "@/lib/prisma";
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

export async function getHomeFeedDeals(filters: FeedFilters) {
  const now = new Date();
  const allDeals = await prisma.deal.findMany({
    select: dealCardSelect,
    orderBy: { createdAt: "desc" },
  });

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

  return { deals, availableBrands, availableSizes, now };
}

export async function getDealDetail(id: string, currentUserId?: string) {
  const now = new Date();
  const deal = await prisma.deal.findUnique({
    where: { id },
    select: {
      ...dealCardSelect,
      shopUrl: true,
      author: {
        select: { id: true, name: true },
      },
    },
  });

  if (!deal) return null;

  const [relatedRaw, existingVote, rawComments] = await Promise.all([
    prisma.deal.findMany({
      where: {
        id: { not: deal.id },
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

  return { deal, related, userVote, comments, now };
}
