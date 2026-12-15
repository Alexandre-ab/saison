import { prisma } from "@/lib/prisma";
import { type CategoryValue, sortDealsActiveFirst } from "@/lib/deals";

export async function getHomeFeedDeals(category?: CategoryValue) {
  const now = new Date();
  const deals = await prisma.deal.findMany({
    where: category ? { category } : undefined,
    orderBy: [{ temperature: "desc" }, { createdAt: "desc" }],
    select: {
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
    },
  });

  return { deals: sortDealsActiveFirst(deals, now), now };
}
