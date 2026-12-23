import { describe, expect, it } from "vitest";
import {
  MIN_FEED_DISCOUNT_PERCENT,
  ingestBatchSchema,
  ingestItemSchema,
  isDiscountHighEnough,
  moderationStatusSchema,
  normalizeFeedRow,
  prepareFeedItems,
} from "@/lib/ingest";
import { verifyIngestBearerToken } from "@/lib/ingest-auth";

const validItem = {
  externalId: "awin:1234:sku-1",
  title: "Sneakers cuir basses",
  brand: "Maison Test",
  category: "sneakers",
  originalPrice: 120,
  promoPrice: 72,
  shopUrl: "https://boutique.example.com/p/sku-1?utm_source=x",
  imageUrl: "https://cdn.example.com/sku-1.jpg",
};

describe("ingestItemSchema", () => {
  it("valide une offre complète et calcule les centimes et la remise", () => {
    const result = ingestItemSchema.parse({ ...validItem, sizes: ["42", "43", "42"], promoCode: "hiver" });
    expect(result.originalPriceCents).toBe(12000);
    expect(result.promoPriceCents).toBe(7200);
    expect(result.sizes).toEqual(["42", "43"]);
    expect(result.promoCode).toBe("HIVER");
    expect(result.language).toBe("fr");
  });

  it("replie sur une taille par défaut si le flux n'en précise pas", () => {
    expect(ingestItemSchema.parse(validItem).sizes).toEqual(["36"]);
    expect(ingestItemSchema.parse({ ...validItem, category: "accessoires" }).sizes).toEqual(["Taille unique"]);
  });

  it("rejette prix incohérents, URL non http(s), image non https et tailles hors catégorie", () => {
    expect(ingestItemSchema.safeParse({ ...validItem, promoPrice: 120 }).success).toBe(false);
    expect(ingestItemSchema.safeParse({ ...validItem, shopUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(ingestItemSchema.safeParse({ ...validItem, imageUrl: "http://cdn.example.com/a.jpg" }).success).toBe(false);
    expect(ingestItemSchema.safeParse({ ...validItem, imageUrl: "/deals/../secret" }).success).toBe(false);
    expect(ingestItemSchema.safeParse({ ...validItem, imageUrl: "/deals/sneaker-runner.jpg" }).success).toBe(true);
    expect(ingestItemSchema.safeParse({ ...validItem, sizes: ["XL"] }).success).toBe(false);
    expect(ingestItemSchema.safeParse({ ...validItem, category: "maison" }).success).toBe(false);
    expect(ingestItemSchema.safeParse({ ...validItem, expiresAt: "2000-01-01" }).success).toBe(false);
  });

  it("borne la taille des lots", () => {
    expect(ingestBatchSchema.safeParse({ items: [] }).success).toBe(false);
    expect(ingestBatchSchema.safeParse({ items: Array(101).fill(validItem) }).success).toBe(false);
    expect(ingestBatchSchema.safeParse({ items: [validItem] }).success).toBe(true);
  });

  it("borne la remise minimale par source (10..90, défaut 25)", () => {
    expect(ingestBatchSchema.parse({ items: [validItem] }).minDiscount).toBe(MIN_FEED_DISCOUNT_PERCENT);
    expect(ingestBatchSchema.parse({ items: [validItem], minDiscount: 40 }).minDiscount).toBe(40);
    expect(ingestBatchSchema.safeParse({ items: [validItem], minDiscount: 5 }).success).toBe(false);
    expect(ingestBatchSchema.safeParse({ items: [validItem], minDiscount: 95 }).success).toBe(false);
    expect(ingestBatchSchema.safeParse({ items: [validItem], minDiscount: 30.5 }).success).toBe(false);
  });
});

describe("filtre de remise minimale", () => {
  it(`écarte les offres sous ${MIN_FEED_DISCOUNT_PERCENT} %`, () => {
    expect(isDiscountHighEnough(ingestItemSchema.parse({ ...validItem, promoPrice: 100 }))).toBe(false);
    expect(isDiscountHighEnough(ingestItemSchema.parse({ ...validItem, promoPrice: 90 }))).toBe(true);
  });

  it("respecte un seuil propre à la source", () => {
    expect(isDiscountHighEnough(ingestItemSchema.parse({ ...validItem, promoPrice: 90 }), 40)).toBe(false);
    expect(isDiscountHighEnough(ingestItemSchema.parse({ ...validItem, promoPrice: 100 }), 10)).toBe(true);
  });
});

describe("verifyIngestBearerToken", () => {
  const secret = "un-secret-de-test-assez-long";

  it("accepte uniquement le bon jeton Bearer", () => {
    expect(verifyIngestBearerToken(`Bearer ${secret}`, secret)).toBe(true);
    expect(verifyIngestBearerToken(`bearer ${secret}`, secret)).toBe(true);
    expect(verifyIngestBearerToken(`Bearer ${secret}x`, secret)).toBe(false);
    expect(verifyIngestBearerToken(secret, secret)).toBe(false);
    expect(verifyIngestBearerToken(null, secret)).toBe(false);
  });

  it("refuse si aucun secret (ou un secret trop court) n'est configuré", () => {
    expect(verifyIngestBearerToken("Bearer ", "")).toBe(false);
    expect(verifyIngestBearerToken("Bearer abc", undefined)).toBe(false);
    expect(verifyIngestBearerToken("Bearer court", "court")).toBe(false);
  });
});

describe("normalizeFeedRow", () => {
  it("convertit une ligne Awin (CSV, prix en texte)", () => {
    const row = normalizeFeedRow({
      aw_product_id: "98765",
      merchant_id: "4321",
      product_name: "Hoodie molleton épais",
      brand_name: "Atelier Nord",
      category_name: "Sweats & Hoodies",
      rrp_price: "89,90",
      search_price: "49.00",
      aw_deep_link: "https://www.awin1.com/pclick.php?p=98765",
      merchant_image_url: "https://images.example.com/hoodie.jpg",
      voucher_code: "",
      size: "s|M|xxl|99",
    });
    expect(row).toMatchObject({
      externalId: "awin:4321:98765",
      category: "streetwear",
      originalPrice: 89.9,
      promoPrice: 49,
      sizes: ["S", "M", "XXL"],
      promoCode: undefined,
    });
    expect(ingestItemSchema.safeParse(row).success).toBe(true);
  });

  it("garde un externalId générique fourni tel quel (JSON)", () => {
    const row = normalizeFeedRow({ ...validItem, category: "Baskets" });
    expect(row).toMatchObject({ externalId: "awin:1234:sku-1", category: "sneakers" });
  });

  it("retourne null si un champ essentiel manque ou si la devise n'est pas EUR", () => {
    expect(normalizeFeedRow({ product_name: "Sans prix", brand_name: "X" })).toBeNull();
    expect(normalizeFeedRow({ ...validItem, category: "électroménager" })).toBeNull();
    expect(normalizeFeedRow({ ...validItem, currency: "USD" })).toBeNull();
    expect(normalizeFeedRow({ ...validItem, Currency: "GBP" })).toBeNull();
  });

  it("normalise un flux Impact.com (clés PascalCase) et Effiliation (clés FR)", () => {
    const impact = normalizeFeedRow({
      CatalogItemId: "imp-77",
      Name: "Court Sneaker Cream",
      Manufacturer: "Atelier Nord",
      OriginalPrice: "150.00",
      CurrentPrice: "95.00",
      Url: "https://shop.example.com/court",
      ImageUrl: "https://cdn.example.com/court.jpg",
      Category: "Shoes > Sneakers",
      Size: "41/42/43",
      Currency: "EUR",
    });
    expect(impact).toMatchObject({
      externalId: "impact:imp-77",
      category: "sneakers",
      originalPrice: 150,
      promoPrice: 95,
      sizes: ["41", "42", "43"],
    });

    const effiliation = normalizeFeedRow({
      id: "eff-99",
      nom: "Veste Canvas Sable",
      marque: "Rive Studio",
      prix_barre: "180 €",
      prix: "110 €",
      lien: "https://shop.example.com/veste",
      image: "https://cdn.example.com/veste.jpg",
      categorie: "Streetwear",
      tailles: "M/L",
      code_promo: "MODE15",
    });
    expect(effiliation).toMatchObject({
      externalId: "feed:eff-99",
      brand: "Rive Studio",
      originalPrice: 180,
      promoPrice: 110,
      sizes: ["M", "L"],
      promoCode: "MODE15",
    });
  });
});

describe("prepareFeedItems", () => {
  it("garde les lignes valides et compte les ignorées", () => {
    const { items, skippedInvalid } = prepareFeedItems([
      validItem,
      { product_name: "Sans prix", brand_name: "X" },
      { ...validItem, externalId: "awin:1234:sku-2", shopUrl: "javascript:alert(1)" },
    ]);
    expect(items).toHaveLength(1);
    expect(skippedInvalid).toBe(2);
  });
});

describe("moderationStatusSchema", () => {
  it("n'accepte que publier ou rejeter", () => {
    expect(moderationStatusSchema.safeParse({ status: "published" }).success).toBe(true);
    expect(moderationStatusSchema.safeParse({ status: "rejected" }).success).toBe(true);
    expect(moderationStatusSchema.safeParse({ status: "pending" }).success).toBe(false);
    expect(moderationStatusSchema.safeParse({ status: "published", clearExpiration: true }).success).toBe(true);
    expect(moderationStatusSchema.safeParse({ status: "published", clearExpiration: "oui" }).success).toBe(false);
  });
});
