import { getCloudflareEnv } from "@/lib/cloudflare";
import {
  formatPriceEur,
  getCategoryLabel,
  getDealPricing,
  getExpirationInfo,
  getMerchantDisplayName,
} from "@/lib/deals";

export const DEFAULT_SITE_URL = "https://saison.saison-fr.workers.dev";

export interface SeoDeal {
  id: string;
  title: string;
  brand: string;
  category: string;
  originalPriceCents: number;
  promoPriceCents: number;
  lowestPrice30dCents: number | null;
  promoCode: string | null;
  imageUrl: string;
  shopUrl: string;
  expiresAt: Date | null;
}

/** Origine `http(s)://hôte` sans `/` final (`AUTH_URL` peut contenir `/api/auth`), sinon `null`. */
function parseSiteOrigin(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value || !/^https?:\/\//i.test(value) || !URL.canParse(value)) return null;
  return new URL(value).origin;
}

/** Adresse publique du site : `AUTH_URL`, puis `NEXT_PUBLIC_SITE_URL`, puis l'adresse de production. */
export async function getSiteBaseUrl(): Promise<string> {
  const env = await getCloudflareEnv();
  return (
    parseSiteOrigin(env?.AUTH_URL) ??
    parseSiteOrigin(process.env.AUTH_URL) ??
    parseSiteOrigin(env?.NEXT_PUBLIC_SITE_URL) ??
    parseSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL) ??
    DEFAULT_SITE_URL
  );
}

/** URL absolue `http(s)` ; une valeur inexploitable renvoie vers `baseUrl`. */
export function resolveAbsoluteUrl(pathOrUrl: string, baseUrl: string): string {
  if (!URL.canParse(pathOrUrl, baseUrl)) return baseUrl;
  const url = new URL(pathOrUrl, baseUrl);
  return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : baseUrl;
}

/** « Marque Titre », sans répéter la marque si le titre commence déjà par ce mot entier. */
function getProductLabel(deal: Pick<SeoDeal, "brand" | "title">): string {
  const brand = deal.brand.trim();
  const title = deal.title.trim();
  const startsWithBrand =
    title.slice(0, brand.length).toLowerCase() === brand.toLowerCase() &&
    !/^[\p{L}\p{N}]/u.test(title.slice(brand.length));
  return startsWithBrand ? title : `${brand} ${title}`;
}

export function buildDealMetadataTitle(
  deal: Pick<
    SeoDeal,
    "brand" | "title" | "originalPriceCents" | "promoPriceCents" | "lowestPrice30dCents"
  >
): string {
  const { discountPercent } = getDealPricing(deal);
  const suffix = discountPercent > 0 ? ` (−${discountPercent} %)` : "";
  return `${getProductLabel(deal)} à ${formatPriceEur(deal.promoPriceCents)}${suffix} — Saison`;
}

export function buildDealMetadataDescription(
  deal: Omit<SeoDeal, "id" | "imageUrl" | "title" | "brand">,
  now: Date = new Date()
): string {
  const { isExpired } = getExpirationInfo(deal.expiresAt, now);
  const merchant = getMerchantDisplayName(deal.shopUrl);
  const { referencePriceCents, savingsCents } = getDealPricing(deal);

  let offer = `${getCategoryLabel(deal.category)} à ${formatPriceEur(deal.promoPriceCents)}`;
  if (savingsCents > 0) {
    offer += ` au lieu de ${formatPriceEur(referencePriceCents)}`;
  }
  if (merchant) offer += ` chez ${merchant}`;

  return [
    isExpired ? `Offre expirée : ${offer}.` : `${offer}.`,
    deal.promoCode && !isExpired ? `Code promo : ${deal.promoCode}.` : null,
    "Bon plan partagé par la communauté Saison.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Données structurées Schema.org `Product` + `Offer`. */
export function buildDealJsonLd(deal: SeoDeal, baseUrl: string, now: Date = new Date()) {
  const { isExpired } = getExpirationInfo(deal.expiresAt, now);

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: deal.title,
    brand: { "@type": "Brand", name: deal.brand },
    image: resolveAbsoluteUrl(deal.imageUrl, baseUrl),
    offers: {
      "@type": "Offer",
      priceCurrency: "EUR",
      price: (deal.promoPriceCents / 100).toFixed(2),
      url: `${baseUrl}/deals/${deal.id}`,
      availability: isExpired
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
      ...(deal.expiresAt
        ? { priceValidUntil: deal.expiresAt.toISOString().slice(0, 10) }
        : {}),
    },
  };
}

/** Échappe `<` : un titre contenant `</script>` ne peut pas sortir de la balise JSON-LD. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
