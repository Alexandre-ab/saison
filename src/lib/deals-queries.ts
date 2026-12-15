import { prisma } from "@/lib/prisma";
import { type CategoryValue, sortDealsActiveFirst } from "@/lib/deals";

const dealCardSelect = {
  id: true,
  title: true,
  brand: true,
  category: true,
  language: true,
  originalPriceCents: true,
  promoPriceCents: true,
  promoCode: true,
  imageUrl: true,
  expiresAt: true,
  temperature: true,
} as const;

export async function getHomeFeedDeals(category?: CategoryValue) {
  const now = new Date();
  const deals = await prisma.deal.findMany({
    where: category ? { category } : undefined,
    orderBy: [{ temperature: "desc" }, { createdAt: "desc" }],
    select: dealCardSelect,
  });

  return { deals: sortDealsActiveFirst(deals, now), now };
}

export async function getDealDetail(id: string) {
  const now = new Date();
  const deal = await prisma.deal.findUnique({
    where: { id },
    select: {
      ...dealCardSelect,
      sizes: true,
      shopUrl: true,
      createdAt: true,
      author: {
        select: { id: true, name: true },
      },
    },
  });

  if (!deal) return null;

  const relatedRaw = await prisma.deal.findMany({
    where: {
      id: { not: deal.id },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: [{ temperature: "desc" }, { createdAt: "desc" }],
    take: 8,
    select: dealCardSelect,
  });

  // Privilégie la même catégorie tout en complétant jusqu'à 4 offres à comparer
  const sameCategory = relatedRaw.filter((d) => d.category === deal.category);
  const others = relatedRaw.filter((d) => d.category !== deal.category);
  const related = [...sameCategory, ...others].slice(0, 4);

  return { deal, related, now };
}
