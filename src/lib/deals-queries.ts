import { prisma } from "@/lib/prisma";
import { sortDealsActiveFirst } from "@/lib/deals";

export async function getHomeFeedDeals() {
  const now = new Date();
  const deals = await prisma.deal.findMany({
    orderBy: [{ temperature: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      brand: true,
      category: true,
      language: true,
      originalPriceCents: true,
      promoPriceCents: true,
      imageUrl: true,
      expiresAt: true,
      temperature: true,
    },
  });

  return { deals: sortDealsActiveFirst(deals, now), now };
}
