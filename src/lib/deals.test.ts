import { describe, expect, it } from "vitest";
import {
  calculateDiscountPercent,
  formatPriceEur,
  getDealPricing,
  getExpirationInfo,
  getMerchantDisplayName,
  getSafeExternalUrl,
  getTemperatureTier,
  parseCategoryFilter,
  parseSizes,
  sortDealsActiveFirst,
} from "./deals";

describe("calculateDiscountPercent", () => {
  it("calcule le pourcentage de réduction arrondi", () => {
    expect(calculateDiscountPercent(16500, 9900)).toBe(40);
    expect(calculateDiscountPercent(10000, 7500)).toBe(25);
  });

  it("retourne 0 si pas de réduction ou prix invalide", () => {
    expect(calculateDiscountPercent(10000, 10000)).toBe(0);
    expect(calculateDiscountPercent(10000, 12000)).toBe(0);
    expect(calculateDiscountPercent(0, 5000)).toBe(0);
  });
});

describe("getDealPricing", () => {
  const base = { originalPriceCents: 20000, promoPriceCents: 9000 };
  const merchant = {
    referencePriceCents: 20000,
    referenceKind: "merchant",
    referenceLabel: "Prix de référence annoncé par le marchand",
    discountPercent: 55,
    savingsCents: 11000,
  };

  it("utilise le prix du marchand sans prix le plus bas sur 30 jours", () => {
    expect(getDealPricing({ ...base, lowestPrice30dCents: null })).toEqual(merchant);
    expect(getDealPricing({ ...base, lowestPrice30dCents: 0 })).toEqual(merchant);
  });

  it("donne la priorité au prix le plus bas sur 30 jours", () => {
    expect(getDealPricing({ ...base, lowestPrice30dCents: 12000 })).toEqual({
      referencePriceCents: 12000,
      referenceKind: "lowest30d",
      referenceLabel: "Prix le plus bas sur 30 jours",
      discountPercent: 25,
      savingsCents: 3000,
    });
  });

  it("n'annonce aucune remise si le prix le plus bas est inférieur ou égal au prix promo", () => {
    for (const lowestPrice30dCents of [9000, 8000]) {
      expect(getDealPricing({ ...base, lowestPrice30dCents })).toMatchObject({
        discountPercent: 0,
        savingsCents: 0,
      });
    }
  });
});

describe("formatPriceEur", () => {
  it("formate les prix entiers sans décimales et les centimes si présents", () => {
    expect(formatPriceEur(9900).replace(/\s/g, " ")).toBe("99 €");
    expect(formatPriceEur(8950).replace(/\s/g, " ")).toBe("89,50 €");
  });
});

describe("getTemperatureTier", () => {
  it("renvoie un palier circulaire éditorial sans chiffres selon l'intensité", () => {
    expect(getTemperatureTier(30)).toEqual({
      icon: "flame",
      label: "Pépite",
      tone: "hot",
      fillRatio: 1,
      filled: true,
    });
    expect(getTemperatureTier(12)).toMatchObject({
      icon: "flame",
      tone: "warm",
      fillRatio: 0.68,
      filled: false,
    });
    expect(getTemperatureTier(3)).toMatchObject({
      icon: "flame",
      tone: "mild",
      fillRatio: 0.35,
    });
    expect(getTemperatureTier(0)).toMatchObject({
      icon: "sparkle",
      tone: "neutral",
      fillRatio: 0,
    });
    expect(getTemperatureTier(-2)).toMatchObject({
      icon: "snowflake",
      tone: "cold",
    });
  });
});

describe("getExpirationInfo", () => {
  const now = new Date("2026-12-15T12:00:00Z");

  it("détecte les deals expirés", () => {
    const expired = new Date("2026-12-15T11:00:00Z");
    expect(getExpirationInfo(expired, now)).toEqual({
      isExpired: true,
      isUrgent: false,
      label: "Expiré",
    });
  });

  it("affiche les heures (urgent) ou jours restants", () => {
    const inFiveHours = new Date("2026-12-15T17:00:00Z");
    const inThreeDays = new Date("2026-12-18T12:00:00Z");

    expect(getExpirationInfo(inFiveHours, now)).toEqual({
      isExpired: false,
      isUrgent: true,
      label: "5 h restantes",
    });
    expect(getExpirationInfo(inThreeDays, now)).toEqual({
      isExpired: false,
      isUrgent: false,
      label: "3 jours restants",
    });
  });

  it("gère l'absence de date d'expiration", () => {
    expect(getExpirationInfo(null, now)).toEqual({
      isExpired: false,
      isUrgent: false,
      label: null,
    });
  });
});

describe("parseCategoryFilter", () => {
  it("accepte uniquement les catégories connues", () => {
    expect(parseCategoryFilter("sneakers")).toBe("sneakers");
    expect(parseCategoryFilter("inconnue")).toBeUndefined();
    expect(parseCategoryFilter(undefined)).toBeUndefined();
  });
});

describe("parseSizes", () => {
  it("parse un tableau JSON valide et ignore les valeurs invalides", () => {
    expect(parseSizes('["S","M","L"]')).toEqual(["S", "M", "L"]);
    expect(parseSizes("not-json")).toEqual([]);
  });
});

describe("sortDealsActiveFirst", () => {
  it("place les deals actifs avant les expirés puis trie par score décroissant", () => {
    const now = new Date("2026-12-15T12:00:00Z");
    const items = [
      { id: "expired-hot", expiresAt: new Date("2026-12-15T10:00:00Z"), temperature: 50 },
      { id: "active-low", expiresAt: new Date("2026-12-16T12:00:00Z"), temperature: 5 },
      { id: "active-high", expiresAt: null, temperature: 20 },
    ];

    expect(sortDealsActiveFirst(items, now).map((d) => d.id)).toEqual([
      "active-high",
      "active-low",
      "expired-hot",
    ]);
  });
});

describe("getSafeExternalUrl", () => {
  it("n'autorise que les URLs http et https valides", () => {
    expect(getSafeExternalUrl("https://shop.example.com/item")).toBe(
      "https://shop.example.com/item"
    );
    expect(getSafeExternalUrl("http://shop.example.com")).toBe(
      "http://shop.example.com/"
    );
    expect(getSafeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeExternalUrl("not-a-url")).toBeNull();
  });
});

describe("getMerchantDisplayName", () => {
  it("retourne le nom de domaine marchand sans www et en minuscules", () => {
    expect(getMerchantDisplayName("https://www.zalando.fr/produit")).toBe("zalando.fr");
    expect(getMerchantDisplayName("https://ENDCLOTHING.COM/eu/item?ref=1")).toBe(
      "endclothing.com"
    );
    expect(getMerchantDisplayName("http://jdsports.fr/p")).toBe("jdsports.fr");
  });

  it("retourne null pour les URLs invalides ou non sûres", () => {
    expect(getMerchantDisplayName("not-a-url")).toBeNull();
    expect(getMerchantDisplayName("javascript:alert(1)")).toBeNull();
    expect(getMerchantDisplayName("")).toBeNull();
  });
});
