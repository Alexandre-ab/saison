import type { MetadataRoute } from "next";
import { getSiteBaseUrl } from "@/lib/seo";

// AUTH_URL est un secret du Worker : absent au build, il doit être lu à chaque requête
export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const baseUrl = await getSiteBaseUrl();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/go/", "/admin", "/api/", "/profile"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
