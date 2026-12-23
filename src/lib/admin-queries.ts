import { domainMatches, normalizeDomain } from "@/lib/affiliate";
import { getSafeExternalUrl } from "@/lib/deals";
import { getPrisma } from "@/lib/prisma";
import { formatReportReasons } from "@/lib/report-schemas";

const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_LIMIT = 10;
const REPORTED_LIMIT = 20;

const moderationDealSelect = {
  id: true,
  title: true,
  brand: true,
  imageUrl: true,
  shopUrl: true,
  originalPriceCents: true,
  promoPriceCents: true,
  lowestPrice30dCents: true,
  source: true,
} as const;

export function extractShopDomain(shopUrl: string): string | null {
  const safe = getSafeExternalUrl(shopUrl);
  return safe ? normalizeDomain(new URL(safe).hostname) || null : null;
}

/** Offres signalées, de la plus récemment signalée à la plus ancienne. */
async function getReportedDeals() {
  const prisma = await getPrisma();
  const latest = await prisma.report.groupBy({
    by: ["dealId"],
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
    take: REPORTED_LIMIT,
  });
  const rank = new Map(latest.map((row, index) => [row.dealId, index]));
  const deals = await prisma.deal.findMany({
    where: { id: { in: [...rank.keys()] } },
    select: { ...moderationDealSelect, status: true, expiresAt: true, reports: { select: { reason: true } } },
  });

  const now = new Date();
  return deals
    .sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
    .map(({ status, expiresAt, reports, ...deal }) => ({
      ...deal,
      reports: {
        count: reports.length,
        reasons: formatReportReasons(reports.map((report) => report.reason)),
        hidden: status !== "published",
        expired: expiresAt !== null && expiresAt <= now,
      },
    }));
}

/** Offres les plus cliquées, de la première à la dernière : seules ces offres sont lues. */
async function getTopClickedDeals() {
  const prisma = await getPrisma();
  const top = await prisma.outboundClick.groupBy({
    by: ["dealId"],
    _count: { dealId: true },
    orderBy: { _count: { dealId: "desc" } },
    take: TOP_LIMIT,
  });
  const deals = await prisma.deal.findMany({
    where: { id: { in: top.map((row) => row.dealId) } },
    select: { id: true, title: true, brand: true, shopUrl: true },
  });
  const clicksById = new Map(top.map((row) => [row.dealId, row._count.dealId]));
  return deals
    .map((deal) => ({ ...deal, clicks: clicksById.get(deal.id) ?? 0 }))
    .sort((a, b) => b.clicks - a.clicks);
}

export async function getAdminDashboardData() {
  const prisma = await getPrisma();
  const now = Date.now();

  const [
    clicksLast7Days,
    clicksLast30Days,
    clicksTotal,
    topDeals,
    merchants,
    pendingDeals,
    feedPublished,
    feedSources,
    reportedDeals,
  ] = await Promise.all([
    prisma.outboundClick.count({ where: { createdAt: { gte: new Date(now - 7 * DAY_MS) } } }),
    prisma.outboundClick.count({ where: { createdAt: { gte: new Date(now - 30 * DAY_MS) } } }),
    prisma.outboundClick.count(),
    getTopClickedDeals(),
    prisma.merchantProgram.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.deal.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: moderationDealSelect,
    }),
    prisma.deal.count({ where: { source: "feed", status: "published" } }),
    prisma.feedSource.findMany({ orderBy: { createdAt: "desc" } }),
    getReportedDeals(),
  ]);

  // Boutiques de ces 10 offres seulement, pas de tous les clics
  const clicksByDomain = new Map<string, number>();
  for (const row of topDeals) {
    const domain = extractShopDomain(row.shopUrl);
    if (domain) clicksByDomain.set(domain, (clicksByDomain.get(domain) ?? 0) + row.clicks);
  }

  const topDomains = [...clicksByDomain]
    .map(([domain, clicks]) => ({
      domain,
      clicks,
      hasProgram: merchants.some((m) => m.active && domainMatches(domain, m.domain)),
    }))
    .sort((a, b) => b.clicks - a.clicks);

  return {
    clicks: { last7Days: clicksLast7Days, last30Days: clicksLast30Days, total: clicksTotal },
    topDeals,
    topDomains,
    merchants,
    pendingDeals,
    feedPublished,
    feedSources,
    reportedDeals,
  };
}

export type AdminDashboardData = Awaited<ReturnType<typeof getAdminDashboardData>>;
export type AdminMerchant = AdminDashboardData["merchants"][number];
export type AdminPendingDeal = AdminDashboardData["pendingDeals"][number];
