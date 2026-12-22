import type { MetadataRoute } from "next";
import { slugifyBrand } from "@/lib/brands";
import { getPublishedBrands } from "@/lib/deals-queries";
import { getPrisma } from "@/lib/prisma";
import { getSiteBaseUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

const EXPIRED_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_DEALS = 5000;
const STATIC_PATHS = ["/transparence", "/mentions-legales", "/confidentialite", "/cgu"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const thirtyDaysAgo = new Date(Date.now() - EXPIRED_RETENTION_MS);
  const [baseUrl, prisma] = await Promise.all([getSiteBaseUrl(), getPrisma()]);

  const [deals, brands] = await Promise.all([
    prisma.deal.findMany({
      where: {
        status: "published",
        OR: [{ expiresAt: null }, { expiresAt: { gt: thirtyDaysAgo } }],
      },
      orderBy: { updatedAt: "desc" },
      take: MAX_DEALS,
      select: { id: true, updatedAt: true },
    }),
    getPublishedBrands(),
  ]);
  // Sans doublon : « Nike » et « NIKE » partagent la même page
  const brandSlugs = new Set(brands.map(slugifyBrand).filter(Boolean));

  return [
    { url: `${baseUrl}/`, priority: 1 },
    ...STATIC_PATHS.map((path) => ({ url: `${baseUrl}${path}` })),
    ...Array.from(brandSlugs, (slug) => ({ url: `${baseUrl}/marque/${slug}` })),
    ...deals.map((deal) => ({
      url: `${baseUrl}/deals/${deal.id}`,
      lastModified: deal.updatedAt,
    })),
  ];
}
