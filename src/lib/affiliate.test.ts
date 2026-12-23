import { describe, expect, it } from "vitest";
import {
  buildAffiliateUrl,
  computeShopUrlKey,
  domainMatches,
  findMatchingProgram,
  isLikelyBot,
  parseClickSource,
  stripThirdPartyTracking,
  type AffiliateProgramConfig,
} from "./affiliate";

const awinProgram: AffiliateProgramConfig = {
  id: "prog_1",
  domain: "zalando.fr",
  network: "awin",
  merchantId: "12345",
  publisherId: "99999",
  templateUrl: null,
  active: true,
};

describe("domainMatches & findMatchingProgram", () => {
  it("reconnaît le domaine exact et les sous-domaines sans faux positifs", () => {
    expect(domainMatches("www.zalando.fr", "zalando.fr")).toBe(true);
    expect(domainMatches("shop.zalando.fr", "zalando.fr")).toBe(true);
    expect(domainMatches("evilzalando.fr", "zalando.fr")).toBe(false);
    expect(domainMatches("zalando.fr.evil.com", "zalando.fr")).toBe(false);
  });

  it("privilégie le programme actif le plus spécifique", () => {
    const programs: AffiliateProgramConfig[] = [
      awinProgram,
      { ...awinProgram, id: "prog_sub", domain: "shop.zalando.fr" },
      { ...awinProgram, id: "prog_off", domain: "m.zalando.fr", active: false },
    ];
    expect(findMatchingProgram("shop.zalando.fr", programs)?.id).toBe("prog_sub");
    expect(findMatchingProgram("m.zalando.fr", programs)?.id).toBe("prog_1");
  });
});

describe("stripThirdPartyTracking", () => {
  it("retire les tags affiliés et UTM tiers tout en gardant les paramètres produit", () => {
    const cleaned = stripThirdPartyTracking(
      "https://www.zalando.fr/sneaker.html?size=42&utm_source=spam&tag=user-21&fbclid=xyz"
    );
    expect(cleaned).toBe("https://www.zalando.fr/sneaker.html?size=42");
  });

  it("rejette les schémas dangereux", () => {
    expect(stripThirdPartyTracking("javascript:alert(1)")).toBeNull();
  });
});

describe("computeShopUrlKey", () => {
  const url = `https://www.zalando.fr/${"sneaker-".repeat(20)}.html?size=42`;

  it("donne la même empreinte à une même URL, tags de suivi compris ou non", () => {
    const key = computeShopUrlKey(url);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(computeShopUrlKey(`${url}&utm_source=spam&tag=user-21`)).toBe(key);
    expect(computeShopUrlKey("https://example.com/")).toBe(
      "0f115db062b7c0dd030b16878c99dea5c354b49dc37b38eb8846179c7783e9d7"
    );
  });

  it("distingue deux URL qui ne diffèrent qu'à la fin", () => {
    expect(computeShopUrlKey(url)).not.toBe(computeShopUrlKey(url.replace("size=42", "size=43")));
  });

  it("renvoie null si l'URL est refusée", () => {
    expect(computeShopUrlKey("javascript:alert(1)")).toBeNull();
    expect(computeShopUrlKey("pas une url")).toBeNull();
  });
});

describe("buildAffiliateUrl", () => {
  it("génère un deep-link Awin avec SubID saison_<dealId>", () => {
    const url = buildAffiliateUrl({
      shopUrl: "https://www.zalando.fr/item?size=42&tag=tiers",
      dealId: "deal_1",
      program: awinProgram,
    });

    expect(url).not.toBeNull();
    const parsed = new URL(url!);
    expect(parsed.hostname).toBe("www.awin1.com");
    expect(parsed.searchParams.get("awinmid")).toBe("12345");
    expect(parsed.searchParams.get("awinaffid")).toBe("99999");
    expect(parsed.searchParams.get("clickref")).toBe("saison_deal_1");
    expect(parsed.searchParams.get("ued")).toBe(
      "https://www.zalando.fr/item?size=42"
    );
  });

  it("utilise Skimlinks en filet de sécurité si configuré et aucun programme direct", () => {
    const url = buildAffiliateUrl({
      shopUrl: "https://boutique-inconnue.fr/veste",
      dealId: "deal_2",
      program: null,
      fallbackSkimlinksId: "1234X5678",
    });

    const parsed = new URL(url!);
    expect(parsed.hostname).toBe("go.skimresources.com");
    expect(parsed.searchParams.get("id")).toBe("1234X5678");
    expect(parsed.searchParams.get("xcust")).toBe("saison_deal_2");
  });

  it("retourne l'URL marchande nettoyée si aucun programme ni Skimlinks", () => {
    const url = buildAffiliateUrl({
      shopUrl: "https://boutique.fr/pull?utm_medium=cpc",
      dealId: "deal_3",
      program: null,
    });
    expect(url).toBe("https://boutique.fr/pull");
  });
});

describe("isLikelyBot", () => {
  it("détecte les crawlers courants sans bloquer les navigateurs", () => {
    expect(isLikelyBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isLikelyBot("curl/8.5.0")).toBe(true);
    expect(isLikelyBot("Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605.1")).toBe(
      false
    );
  });
});

describe("parseClickSource", () => {
  it.each(["detail", "mobile-cta", "feed-grid", "feed-list", "social"] as const)(
    "accepte la source valide %s",
    (source) => {
      expect(parseClickSource(source)).toBe(source);
    }
  );

  it.each([null, undefined, "", "invalid", "DETAIL", "feed-card"])(
    "retombe sur detail pour la source invalide %s",
    (source) => {
      expect(parseClickSource(source)).toBe("detail");
    }
  );
});
