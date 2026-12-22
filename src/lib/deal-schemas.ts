import { z } from "zod";
import { SIZES_BY_CATEGORY } from "@/lib/deals";

const categoryEnum = z.enum([
  "sneakers",
  "streetwear",
  "luxe",
  "sport",
  "accessoires",
]);

const languageEnum = z.enum(["fr", "en"]);

function parsePriceToCents(raw: number): number {
  return Math.round(raw * 100);
}

const priceField = z
  .number({ error: "Prix invalide." })
  .finite("Prix invalide.")
  .min(0.01, "Le prix doit être d'au moins 0,01 €.")
  .max(50000, "Le prix semble trop élevé.");

/** Champ facultatif : absent ou vide → `null`. */
const lowestPrice30dField = z.preprocess(
  (value) => {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") return value;
    const raw = value.trim().replace(",", ".");
    return raw === "" ? null : Number(raw);
  },
  z
    .number({ error: "Prix le plus bas sur 30 jours invalide." })
    .min(0.01, "Le prix le plus bas sur 30 jours doit être d'au moins 0,01 €.")
    .max(100000, "Le prix le plus bas sur 30 jours semble trop élevé.")
    .nullable()
);

export const createDealSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Le titre doit contenir au moins 3 caractères.")
      .max(120, "Le titre ne doit pas dépasser 120 caractères."),
    brand: z
      .string()
      .trim()
      .min(1, "La marque est requise.")
      .max(60, "La marque ne doit pas dépasser 60 caractères."),
    category: categoryEnum,
    language: languageEnum.default("fr"),
    sizes: z
      .array(z.string().trim().min(1))
      .min(1, "Sélectionne au moins une taille disponible."),
    originalPrice: priceField,
    promoPrice: priceField,
    lowestPrice30d: lowestPrice30dField.optional(),
    shopUrl: z
      .string()
      .trim()
      .max(500, "Le lien boutique est trop long.")
      .refine((value) => {
        try {
          const parsed = new URL(value);
          return parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch {
          return false;
        }
      }, "Le lien boutique doit commencer par http:// ou https://."),
    promoCode: z
      .string()
      .trim()
      .max(32, "Le code promo ne doit pas dépasser 32 caractères.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val.toUpperCase() : null)),
    expiresAt: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .superRefine((data, ctx) => {
    const allowedSizes = SIZES_BY_CATEGORY[data.category];
    const invalidSize = data.sizes.find((size) => !allowedSizes.includes(size));
    if (invalidSize) {
      ctx.addIssue({
        code: "custom",
        path: ["sizes"],
        message: "Une ou plusieurs tailles ne correspondent pas à la catégorie.",
      });
    }

    if (parsePriceToCents(data.promoPrice) >= parsePriceToCents(data.originalPrice)) {
      ctx.addIssue({
        code: "custom",
        path: ["promoPrice"],
        message: "Le prix promo doit être inférieur au prix initial.",
      });
    }

    if (data.expiresAt) {
      const parsedDate = parseExpirationInput(data.expiresAt);
      if (!parsedDate) {
        ctx.addIssue({
          code: "custom",
          path: ["expiresAt"],
          message: "Date d'expiration invalide.",
        });
      } else if (parsedDate.getTime() <= Date.now()) {
        ctx.addIssue({
          code: "custom",
          path: ["expiresAt"],
          message: "La date d'expiration doit être dans le futur.",
        });
      }
    }
  })
  .transform((data) => ({
    title: data.title,
    brand: data.brand,
    category: data.category,
    language: data.language,
    sizes: Array.from(new Set(data.sizes)),
    originalPriceCents: parsePriceToCents(data.originalPrice),
    promoPriceCents: parsePriceToCents(data.promoPrice),
    lowestPrice30dCents:
      data.lowestPrice30d == null ? null : parsePriceToCents(data.lowestPrice30d),
    shopUrl: data.shopUrl,
    promoCode: data.promoCode,
    expiresAt: data.expiresAt ? parseExpirationInput(data.expiresAt) : null,
  }));

export function parseExpirationInput(raw: string): Date | null {
  // Date HTML (YYYY-MM-DD) → fin de journée UTC pour éviter une expiration immédiate
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split("-").map(Number);
    if (!y || !m || !d) return null;
    const date = new Date(Date.UTC(y, m - 1, d, 23, 59, 59));
    if (
      date.getUTCFullYear() !== y ||
      date.getUTCMonth() !== m - 1 ||
      date.getUTCDate() !== d
    ) {
      return null;
    }
    return date;
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
