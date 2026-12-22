import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCloudflareEnv: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() }));
vi.mock("@/lib/cloudflare", () => ({ getCloudflareEnv: mocks.getCloudflareEnv }));
vi.mock("@/lib/prisma", () => ({
  getPrisma: async () => ({ deal: { findMany: mocks.findMany, groupBy: mocks.groupBy } }),
}));

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  buildDealJsonLd,
  buildDealMetadataDescription,
  buildDealMetadataTitle,
  DEFAULT_SITE_URL,
  getSiteBaseUrl,
  resolveAbsoluteUrl,
  serializeJsonLd,
  type SeoDeal,
} from "./seo";

const BASE = "https://saison.test";
const NOW = new Date("2026-12-22T12:00:00Z");

const deal: SeoDeal = {
  id: "deal1",
  title: "Air Max 90",
  brand: "Nike",
  category: "sneakers",
  originalPriceCents: 15000,
  promoPriceCents: 8990,
  lowestPrice30dCents: null,
  promoCode: "SAISON20",
  imageUrl: "/deals/sneaker.jpg",
  shopUrl: "https://www.zalando.fr/air-max",
  expiresAt: new Date("2026-12-31T22:59:59Z"),
};

/** Intl sépare le montant et « € » par une espace insécable. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

beforeEach(() => {
  mocks.getCloudflareEnv.mockReset().mockResolvedValue(null);
  mocks.findMany.mockReset().mockResolvedValue([]);
  vi.stubEnv("AUTH_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("getSiteBaseUrl", () => {
  it("se replie sur l'adresse de production", async () => {
    expect(await getSiteBaseUrl()).toBe(DEFAULT_SITE_URL);
  });

  it("préfère AUTH_URL (binding Cloudflare puis process.env) à NEXT_PUBLIC_SITE_URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://public.test/");
    expect(await getSiteBaseUrl()).toBe("https://public.test");
    vi.stubEnv("AUTH_URL", "http://localhost:3000/");
    expect(await getSiteBaseUrl()).toBe("http://localhost:3000");
    mocks.getCloudflareEnv.mockResolvedValue({ AUTH_URL: "https://worker.test/api/auth" });
    expect(await getSiteBaseUrl()).toBe("https://worker.test");
  });

  it("ignore une valeur invalide ou non http(s)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://public.test");
    for (const invalid of ["saison.test", "ftp://saison.test", "javascript:alert(1)", "https://"]) {
      vi.stubEnv("AUTH_URL", invalid);
      expect(await getSiteBaseUrl()).toBe("https://public.test");
    }
  });
});

describe("resolveAbsoluteUrl", () => {
  it("résout les chemins relatifs", () => {
    expect(resolveAbsoluteUrl("/deals/a.jpg", BASE)).toBe(`${BASE}/deals/a.jpg`);
    expect(resolveAbsoluteUrl("/api/uploads/b.webp", BASE)).toBe(`${BASE}/api/uploads/b.webp`);
  });

  it("conserve les URL http(s) et écarte le reste", () => {
    expect(resolveAbsoluteUrl("https://cdn.test/a.jpg?w=1", BASE)).toBe("https://cdn.test/a.jpg?w=1");
    expect(resolveAbsoluteUrl("javascript:alert(1)", BASE)).toBe(BASE);
    expect(resolveAbsoluteUrl("https://", BASE)).toBe(BASE);
  });
});

describe("buildDealMetadataTitle", () => {
  it("affiche la remise quand elle existe", () => {
    expect(plain(buildDealMetadataTitle(deal))).toBe("Nike Air Max 90 à 89,90 € (−40 %) — Saison");
  });

  it("omet la remise sans baisse de prix", () => {
    expect(plain(buildDealMetadataTitle({ ...deal, originalPriceCents: 8990 }))).toBe(
      "Nike Air Max 90 à 89,90 € — Saison"
    );
  });

  it("calcule la remise sur le prix le plus bas sur 30 jours s'il est renseigné", () => {
    expect(plain(buildDealMetadataTitle({ ...deal, lowestPrice30dCents: 12000 }))).toBe(
      "Nike Air Max 90 à 89,90 € (−25 %) — Saison"
    );
    expect(plain(buildDealMetadataTitle({ ...deal, lowestPrice30dCents: 8990 }))).toBe(
      "Nike Air Max 90 à 89,90 € — Saison"
    );
  });

  it("ne répète pas une marque déjà en tête du titre", () => {
    expect(plain(buildDealMetadataTitle({ ...deal, title: "NIKE Air Max 90" }))).toBe(
      "NIKE Air Max 90 à 89,90 € (−40 %) — Saison"
    );
  });

  it("garde la marque si le titre commence seulement par les mêmes lettres", () => {
    expect(plain(buildDealMetadataTitle({ ...deal, title: "Nikelab Dunk" }))).toBe(
      "Nike Nikelab Dunk à 89,90 € (−40 %) — Saison"
    );
  });
});

describe("buildDealMetadataDescription", () => {
  it("résume prix, prix barré, boutique et code promo", () => {
    expect(plain(buildDealMetadataDescription(deal, NOW))).toBe(
      "Sneakers à 89,90 € au lieu de 150 € chez zalando.fr. Code promo : SAISON20. Bon plan partagé par la communauté Saison."
    );
  });

  it("cite le prix le plus bas sur 30 jours à la place du prix marchand", () => {
    const text = plain(buildDealMetadataDescription({ ...deal, lowestPrice30dCents: 12000 }, NOW));
    expect(text).toContain("à 89,90 € au lieu de 120 € chez");
    expect(text).not.toContain("150 €");
  });

  it("omet prix barré, boutique et code absents", () => {
    const minimal = { ...deal, originalPriceCents: 8990, promoCode: null, shopUrl: "invalide" };
    expect(plain(buildDealMetadataDescription(minimal, NOW))).toBe(
      "Sneakers à 89,90 €. Bon plan partagé par la communauté Saison."
    );
  });

  it("signale une offre expirée sans son code promo", () => {
    const text = buildDealMetadataDescription({ ...deal, expiresAt: NOW }, NOW);
    expect(text).toMatch(/^Offre expirée : /);
    expect(text).not.toContain("SAISON20");
  });
});

describe("buildDealJsonLd", () => {
  it("décrit une offre active", () => {
    expect(buildDealJsonLd(deal, BASE, NOW)).toEqual({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Air Max 90",
      brand: { "@type": "Brand", name: "Nike" },
      image: `${BASE}/deals/sneaker.jpg`,
      offers: {
        "@type": "Offer",
        priceCurrency: "EUR",
        price: "89.90",
        url: `${BASE}/deals/deal1`,
        availability: "https://schema.org/InStock",
        priceValidUntil: "2026-12-31",
      },
    });
  });

  it("marque une offre expirée OutOfStock", () => {
    const expired = { ...deal, expiresAt: new Date("2026-12-01T00:00:00Z") };
    expect(buildDealJsonLd(expired, BASE, NOW).offers.availability).toBe(
      "https://schema.org/OutOfStock"
    );
  });

  it("omet priceValidUntil sans date d'expiration", () => {
    const { offers } = buildDealJsonLd({ ...deal, expiresAt: null }, BASE, NOW);
    expect(offers).not.toHaveProperty("priceValidUntil");
    expect(offers.availability).toBe("https://schema.org/InStock");
  });
});

describe("serializeJsonLd", () => {
  it("échappe < sans altérer les données", () => {
    const data = { name: "</script><script>alert(1)</script>" };
    const json = serializeJsonLd(data);
    expect(json).not.toContain("<");
    expect(json).toContain("\\u003c/script>");
    expect(JSON.parse(json)).toEqual(data);
  });
});

describe("robots", () => {
  it("bloque les zones privées et annonce le sitemap", async () => {
    vi.stubEnv("AUTH_URL", BASE);
    expect(await robots()).toEqual({
      rules: {
        userAgent: "*",
        allow: "/",
        disallow: ["/go/", "/admin", "/api/", "/profile"],
      },
      sitemap: `${BASE}/sitemap.xml`,
    });
  });
});

describe("sitemap", () => {
  it("liste les pages publiques, les marques sans doublon puis les offres", async () => {
    vi.stubEnv("AUTH_URL", BASE);
    mocks.findMany.mockResolvedValue([{ id: "deal1", updatedAt: NOW }]);
    mocks.groupBy.mockResolvedValue(["NIKE", "New Balance", "Nike", "無印良品"].map((brand) => ({ brand })));
    expect(await sitemap()).toEqual([
      { url: `${BASE}/`, priority: 1 },
      { url: `${BASE}/transparence` },
      { url: `${BASE}/mentions-legales` },
      { url: `${BASE}/confidentialite` },
      { url: `${BASE}/cgu` },
      { url: `${BASE}/marque/nike` },
      { url: `${BASE}/marque/new-balance` },
      { url: `${BASE}/deals/deal1`, lastModified: NOW },
    ]);
  });

  it("ne demande que les offres publiées, non expirées depuis plus de 30 jours", async () => {
    vi.useFakeTimers({ now: NOW });
    mocks.groupBy.mockResolvedValue([]);
    await sitemap();
    expect(mocks.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "published" } }));
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: {
        status: "published",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date("2026-11-22T12:00:00Z") } }],
      },
      orderBy: { updatedAt: "desc" },
      take: 5000,
      select: { id: true, updatedAt: true },
    });
  });
});
