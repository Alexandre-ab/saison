import { z } from "zod";
import { SIZES_BY_CATEGORY, calculateDiscountPercent, type CategoryValue } from "@/lib/deals";
import { parseExpirationInput } from "@/lib/deal-schemas";

/** Remise minimale pour qu'une offre issue d'un flux entre dans la file de validation. */
export const MIN_FEED_DISCOUNT_PERCENT = 25;
export const INGEST_BATCH_MAX = 100;

const CATEGORY_VALUES = ["sneakers", "streetwear", "luxe", "sport", "accessoires"] as const;

const isHttpUrl = (value: string) => {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

const isAllowedImageUrl = (value: string) =>
  (value.startsWith("https://") && URL.canParse(value)) ||
  /^\/deals\/[\w.-]+$/.test(value);

const price = z.coerce
  .number({ error: "Prix invalide." })
  .finite("Prix invalide.")
  .min(0.01, "Le prix doit être d'au moins 0,01 €.")
  .max(50000, "Le prix semble trop élevé.");

export const ingestItemSchema = z
  .object({
    externalId: z.string().trim().min(3).max(120),
    title: z.string().trim().min(3).max(120),
    brand: z.string().trim().min(1).max(60),
    category: z.enum(CATEGORY_VALUES, { message: "Catégorie inconnue." }),
    language: z.enum(["fr", "en"]).default("fr"),
    sizes: z.array(z.string().trim().min(1)).max(30).optional(),
    originalPrice: price,
    promoPrice: price,
    shopUrl: z.string().trim().max(500).refine(isHttpUrl, "Lien boutique http(s) requis."),
    imageUrl: z
      .string()
      .trim()
      .max(500)
      .refine(isAllowedImageUrl, "Image https:// ou /deals/... requise."),
    promoCode: z
      .string()
      .trim()
      .max(32)
      .optional()
      .nullable()
      .transform((value) => (value ? value.toUpperCase() : null)),
    expiresAt: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((value) => (value ? parseExpirationInput(value) : null))
      .refine((date) => !date || date.getTime() > Date.now(), "Offre déjà expirée."),
  })
  .superRefine((data, ctx) => {
    if (Math.round(data.promoPrice * 100) >= Math.round(data.originalPrice * 100)) {
      ctx.addIssue({ code: "custom", path: ["promoPrice"], message: "Le prix promo doit être inférieur au prix initial." });
    }
    const allowed = SIZES_BY_CATEGORY[data.category];
    if (data.sizes?.some((size) => !allowed.includes(size))) {
      ctx.addIssue({ code: "custom", path: ["sizes"], message: "Tailles incompatibles avec la catégorie." });
    }
  })
  .transform((data) => {
    const originalPriceCents = Math.round(data.originalPrice * 100);
    const promoPriceCents = Math.round(data.promoPrice * 100);
    return {
      externalId: data.externalId,
      title: data.title,
      brand: data.brand,
      category: data.category,
      language: data.language,
      sizes: data.sizes?.length ? Array.from(new Set(data.sizes)) : [defaultSize(data.category)],
      originalPriceCents,
      promoPriceCents,
      shopUrl: data.shopUrl,
      imageUrl: data.imageUrl,
      promoCode: data.promoCode,
      expiresAt: data.expiresAt,
    };
  });

export const feedMinDiscountSchema = z.coerce
  .number({ error: "Remise minimale invalide." })
  .int("La remise minimale doit être un entier.")
  .min(10, "Remise minimale : 10 % au moins.")
  .max(90, "Remise minimale : 90 % au plus.");

export const ingestBatchSchema = z.object({
  items: z.array(ingestItemSchema).min(1).max(INGEST_BATCH_MAX),
  minDiscount: feedMinDiscountSchema.default(MIN_FEED_DISCOUNT_PERCENT),
});

export type IngestItem = z.infer<typeof ingestItemSchema>;

function defaultSize(category: CategoryValue): string {
  return category === "accessoires" ? "Taille unique" : SIZES_BY_CATEGORY[category][0] ?? "Taille unique";
}

export function isDiscountHighEnough(
  item: Pick<IngestItem, "originalPriceCents" | "promoPriceCents">,
  minDiscount = MIN_FEED_DISCOUNT_PERCENT
): boolean {
  return calculateDiscountPercent(item.originalPriceCents, item.promoPriceCents) >= minDiscount;
}

export const moderationStatusSchema = z.object({
  status: z.enum(["published", "rejected"], { message: "Statut invalide." }),
  /** Avec `published` : retire la date d'expiration (offre marquée expirée à tort). */
  clearExpiration: z.boolean().optional(),
});

// --- Normalisation des lignes de flux officiels (Awin / CSV / JSON générique) ---

type RawRecord = Record<string, unknown>;

function toLowerMap(record: RawRecord): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const [key, value] of Object.entries(record)) {
    const lower = key.toLowerCase();
    if (!map.has(lower)) map.set(lower, value);
  }
  return map;
}

function pick(map: Map<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = map.get(key.toLowerCase());
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return undefined;
}

function isEuroCurrency(raw: string | undefined): boolean {
  if (!raw) return true;
  const cleaned = raw.trim().toUpperCase();
  return cleaned === "EUR" || cleaned === "€";
}

function parseFeedPrice(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/[^\d,.-]/g, "");
  // « 1 299,90 » ou « 1.299,90 » → 1299.90 ; « 1299.90 » inchangé
  const normalized = /,\d{1,2}$/.test(cleaned)
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned.replace(/,/g, "");
  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

const CATEGORY_KEYWORDS: [CategoryValue, RegExp][] = [
  ["sneakers", /sneaker|basket|chaussure|shoe|trainer|running/i],
  ["accessoires", /accessoire|accessor|sac|bag|casquette|cap|bonnet|ceinture|belt|lunette|montre|watch|écharpe|scarf/i],
  ["sport", /sport|fitness|training|yoga|outdoor/i],
  ["luxe", /luxe|luxury|designer|premium/i],
  ["streetwear", /street|hoodie|sweat|t-shirt|tee|jean|veste|jacket|pantalon|vêtement|clothing|apparel/i],
];

function mapCategory(raw: string | undefined): CategoryValue | undefined {
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  if ((CATEGORY_VALUES as readonly string[]).includes(lower)) return lower as CategoryValue;
  return CATEGORY_KEYWORDS.find(([, re]) => re.test(raw))?.[0];
}

/** Ne garde que les tailles autorisées pour la catégorie ; sinon repli côté schéma. */
function parseSizesField(raw: unknown, category: CategoryValue): string[] | undefined {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/[|,;/]/) : [];
  const allowed = SIZES_BY_CATEGORY[category];
  const sizes = list
    .filter((s): s is string => typeof s === "string")
    .map((s) => s.trim().toUpperCase())
    .map((s) => allowed.find((a) => a.toUpperCase() === s))
    .filter((s): s is string => Boolean(s));
  return sizes.length ? sizes : undefined;
}

/**
 * Convertit une ligne brute d'un flux officiel (Awin, Impact.com, Effiliation ou générique)
 * vers le format attendu par `ingestItemSchema`. Retourne `null` si incomplet ou hors EUR.
 */
export function normalizeFeedRow(rawRecord: RawRecord, idPrefix = "feed"): RawRecord | null {
  const map = toLowerMap(rawRecord);
  if (!isEuroCurrency(pick(map, ["currency", "devise"]))) return null;

  const productId = pick(map, [
    "aw_product_id",
    "catalogitemid",
    "merchant_product_id",
    "externalid",
    "id",
    "sku",
  ]);
  const merchantId = pick(map, ["merchant_id", "campaignid"]);
  const title = pick(map, ["product_name", "title", "name", "nom"]);
  const brand = pick(map, ["brand_name", "brand", "manufacturer", "marque"]);
  const shopUrl = pick(map, [
    "aw_deep_link",
    "merchant_deep_link",
    "shopurl",
    "url",
    "lien",
  ]);
  const imageUrl = pick(map, [
    "merchant_image_url",
    "aw_image_url",
    "imageurl",
    "image",
  ]);

  const hasExplicitOldPrice = Boolean(
    pick(map, ["rrp_price", "originalprice", "old_price", "prix_barre"])
  );
  const originalPrice = parseFeedPrice(
    pick(map, ["rrp_price", "originalprice", "old_price", "prix_barre", "price", "prix"])
  );
  const promoPrice = parseFeedPrice(
    pick(
      map,
      hasExplicitOldPrice
        ? ["search_price", "store_price", "currentprice", "promoprice", "sale_price", "price", "prix"]
        : ["search_price", "store_price", "currentprice", "promoprice", "sale_price"]
    )
  );
  const category = mapCategory(
    pick(map, ["category", "category_name", "merchant_category", "categorie"])
  );

  if (!productId || !title || !brand || !shopUrl || !imageUrl || !originalPrice || !promoPrice || !category) {
    return null;
  }

  const isAwin = map.has("aw_product_id");
  const isImpact = map.has("catalogitemid");
  const networkPrefix = isAwin ? "awin" : isImpact ? "impact" : idPrefix;
  const externalId = map.get("externalid")
    ? productId
    : [networkPrefix, merchantId, productId].filter(Boolean).join(":");

  const language = pick(map, ["language", "langue"])?.toLowerCase();
  const rawSizes = map.get("sizes") ?? map.get("size") ?? map.get("tailles") ?? map.get("taille");

  return {
    externalId,
    title: title.slice(0, 120),
    brand: brand.slice(0, 60),
    category,
    language: language === "en" ? "en" : "fr",
    sizes: parseSizesField(rawSizes, category),
    originalPrice,
    promoPrice,
    shopUrl,
    imageUrl,
    promoCode: pick(map, ["voucher_code", "promocode", "code_promo"]),
    expiresAt: pick(map, ["valid_to", "expiresat"]),
  };
}

/**
 * Normalise puis pré-valide chaque ligne : une ligne invalide est écartée au lieu de faire
 * refuser tout le lot par l'API. Utilisé par le CLI et l'import direct dans /admin.
 */
export function prepareFeedItems(records: RawRecord[], idPrefix = "feed") {
  const items = records
    .map((record) => normalizeFeedRow(record, idPrefix))
    .filter((row): row is RawRecord => row !== null && ingestItemSchema.safeParse(row).success);
  return { items, skippedInvalid: records.length - items.length };
}
