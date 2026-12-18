import { domainMatches, normalizeDomain } from "@/lib/affiliate";
import { getSafeExternalUrl } from "@/lib/deals";
import { getPrisma } from "@/lib/prisma";

const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_LIMIT = 10;

export function extractShopDomain(shopUrl: string): string | null {
  const safe = getSafeExternalUrl(shopUrl);
  return safe ? normalizeDomain(new URL(safe).hostname) || null : null;
}

export async function getAdminDashboardData() {
  const prisma = await getPrisma();
  const now = Date.now();

  const [
    clicksLast7Days,
    clicksLast30Days,
    clicksTotal,
    clickedDeals,
    merchants,
    pendingDeals,
    feedPublished,
    feedSources,
  ] = await Promise.all([
    prisma.outboundClick.count({ where: { createdAt: { gte: new Date(now - 7 * DAY_MS) } } }),
    prisma.outboundClick.count({ where: { createdAt: { gte: new Date(now - 30 * DAY_MS) } } }),
    prisma.outboundClick.count(),
    prisma.deal.findMany({
      where: { clicks: { some: {} } },
      select: { id: true, title: true, brand: true, shopUrl: true, _count: { select: { clicks: true } } },
    }),
    prisma.merchantProgram.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.deal.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: {
        id: true,
        title: true,
        brand: true,
        imageUrl: true,
        shopUrl: true,
        originalPriceCents: true,
        promoPriceCents: true,
        source: true,
      },
    }),
    prisma.deal.count({ where: { source: "feed", status: "published" } }),
    prisma.feedSource.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  const dealRows = clickedDeals.map(({ _count, ...deal }) => ({ ...deal, clicks: _count.clicks }));

  const topDeals = [...dealRows].sort((a, b) => b.clicks - a.clicks).slice(0, TOP_LIMIT);

  const clicksByDomain = new Map<string, number>();
  for (const row of dealRows) {
    const domain = extractShopDomain(row.shopUrl);
    if (domain) clicksByDomain.set(domain, (clicksByDomain.get(domain) ?? 0) + row.clicks);
  }

  const topDomains = [...clicksByDomain]
    .map(([domain, clicks]) => ({
      domain,
      clicks,
      hasProgram: merchants.some((m) => m.active && domainMatches(domain, m.domain)),
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, TOP_LIMIT);

  return {
    clicks: { last7Days: clicksLast7Days, last30Days: clicksLast30Days, total: clicksTotal },
    topDeals,
    topDomains,
    merchants,
    pendingDeals,
    feedPublished,
    feedSources,
  };
}

export type AdminDashboardData = Awaited<ReturnType<typeof getAdminDashboardData>>;
export type AdminMerchant = AdminDashboardData["merchants"][number];
export type AdminPendingDeal = AdminDashboardData["pendingDeals"][number];
