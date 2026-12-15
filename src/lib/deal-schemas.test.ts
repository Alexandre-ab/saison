import { describe, expect, it } from "vitest";
import { createDealSchema, parseExpirationInput } from "./deal-schemas";

const basePayload = {
  title: "Mesh Runner Sand",
  brand: "Kova Studio",
  category: "sneakers" as const,
  language: "fr" as const,
  sizes: ["41", "42", "42"],
  originalPrice: 160,
  promoPrice: 99.5,
  shopUrl: "https://shop.example.com/runner",
  promoCode: "  drip15 ",
  expiresAt: "2027-06-15",
};

describe("createDealSchema", () => {
  it("valide, normalise et convertit les prix en centimes", () => {
    const res = createDealSchema.safeParse(basePayload);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.originalPriceCents).toBe(16000);
      expect(res.data.promoPriceCents).toBe(9950);
      expect(res.data.promoCode).toBe("DRIP15");
      expect(res.data.sizes).toEqual(["41", "42"]);
      expect(res.data.expiresAt).toBeInstanceOf(Date);
    }
  });

  it("rejette un prix promo supérieur ou égal au prix initial ou inférieur à 1 centime", () => {
    expect(
      createDealSchema.safeParse({ ...basePayload, promoPrice: 160 }).success
    ).toBe(false);
    expect(
      createDealSchema.safeParse({ ...basePayload, promoPrice: 0.001 }).success
    ).toBe(false);
  });

  it("rejette une URL non http/https", () => {
    const res = createDealSchema.safeParse({
      ...basePayload,
      shopUrl: "javascript:alert(1)",
    });
    expect(res.success).toBe(false);
  });

  it("rejette une taille incohérente avec la catégorie", () => {
    const res = createDealSchema.safeParse({
      ...basePayload,
      category: "sneakers",
      sizes: ["XL"],
    });
    expect(res.success).toBe(false);
  });

  it("rejette une date d'expiration dans le passé ou impossible", () => {
    expect(
      createDealSchema.safeParse({ ...basePayload, expiresAt: "2020-01-01" }).success
    ).toBe(false);
    expect(parseExpirationInput("2027-02-31")).toBeNull();
  });
});
