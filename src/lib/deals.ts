import { z } from "zod";

export const CATEGORIES = [
  { value: "sneakers", label: "Sneakers" },
  { value: "streetwear", label: "Streetwear" },
  { value: "luxe", label: "Luxe" },
  { value: "sport", label: "Sport" },
  { value: "accessoires", label: "Accessoires" },
] as const;

export type CategoryValue = (typeof CATEGORIES)[number]["value"];

const categorySchema = z.enum([
  "sneakers",
  "streetwear",
  "luxe",
  "sport",
  "accessoires",
]);

export function parseCategoryFilter(
  value: string | undefined
): CategoryValue | undefined {
  const result = categorySchema.safeParse(value);
  return result.success ? result.data : undefined;
}

export const SIZES_BY_CATEGORY: Record<CategoryValue, readonly string[]> = {
  sneakers: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47"],
  streetwear: ["XS", "S", "M", "L", "XL", "XXL"],
  luxe: ["XS", "S", "M", "L", "XL", "XXL"],
  sport: ["XS", "S", "M", "L", "XL", "XXL"],
  accessoires: ["Taille unique"],
};

export function getCategoryLabel(category: string): string {
  const match = CATEGORIES.find((item) => item.value === category);
  return match ? match.label : category;
}

export function calculateDiscountPercent(
  originalPriceCents: number,
  promoPriceCents: number
): number {
  if (originalPriceCents <= 0 || promoPriceCents >= originalPriceCents) {
    return 0;
  }
  const discount = Math.round(
    ((originalPriceCents - promoPriceCents) / originalPriceCents) * 100
  );
  return Math.min(99, Math.max(1, discount));
}

export interface DealPricing {
  referencePriceCents: number;
  referenceKind: "lowest30d" | "merchant";
  referenceLabel: string;
  discountPercent: number;
  savingsCents: number;
}

/** Prix de référence (prix barré) et remise : le prix le plus bas sur 30 jours prime s'il est renseigné. */
export function getDealPricing({
  originalPriceCents,
  promoPriceCents,
  lowestPrice30dCents,
}: {
  originalPriceCents: number;
  promoPriceCents: number;
  lowestPrice30dCents: number | null;
}): DealPricing {
  const hasLowest30d = lowestPrice30dCents != null && lowestPrice30dCents > 0;
  const referencePriceCents = hasLowest30d ? lowestPrice30dCents : originalPriceCents;
  return {
    referencePriceCents,
    referenceKind: hasLowest30d ? "lowest30d" : "merchant",
    referenceLabel: hasLowest30d
      ? "Prix le plus bas sur 30 jours"
      : "Prix de référence annoncé par le marchand",
    discountPercent: calculateDiscountPercent(referencePriceCents, promoPriceCents),
    savingsCents: Math.max(0, referencePriceCents - promoPriceCents),
  };
}

export function formatPriceEur(priceCents: number): string {
  const amount = priceCents / 100;
  const hasCents = priceCents % 100 !== 0;

  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(amount);
}

export type TemperatureTone = "hot" | "warm" | "mild" | "neutral" | "cold";
export type TemperatureIcon = "flame" | "sparkle" | "snowflake";

export interface TemperatureTier {
  icon: TemperatureIcon;
  label: string;
  tone: TemperatureTone;
  fillRatio: number;
  filled: boolean;
}

export function getTemperatureTier(score: number): TemperatureTier {
  if (score >= 25) {
    return { icon: "flame", label: "Pépite", tone: "hot", fillRatio: 1, filled: true };
  }
  if (score >= 10) {
    return { icon: "flame", label: "Très chaud", tone: "warm", fillRatio: 0.68, filled: false };
  }
  if (score >= 1) {
    return { icon: "flame", label: "Chaud", tone: "mild", fillRatio: 0.35, filled: false };
  }
  if (score === 0) {
    return { icon: "sparkle", label: "Nouveau", tone: "neutral", fillRatio: 0, filled: false };
  }
  return { icon: "snowflake", label: "Froid", tone: "cold", fillRatio: 0.65, filled: false };
}

export interface ExpirationInfo {
  isExpired: boolean;
  isUrgent: boolean;
  label: string | null;
}

export function getExpirationInfo(
  expiresAt: Date | null,
  now: Date = new Date()
): ExpirationInfo {
  if (!expiresAt) {
    return { isExpired: false, isUrgent: false, label: null };
  }

  const diffMs = expiresAt.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { isExpired: true, isUrgent: false, label: "Expiré" };
  }

  const hours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hours < 24) {
    return { isExpired: false, isUrgent: true, label: `${hours} h restantes` };
  }

  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return {
    isExpired: false,
    isUrgent: false,
    label: days === 1 ? "1 jour restant" : `${days} jours restants`,
  };
}

export function parseSizes(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export function sortDealsActiveFirst<
  T extends { expiresAt: Date | null; temperature: number },
>(deals: T[], now: Date): T[] {
  const nowMs = now.getTime();
  return [...deals].sort((a, b) => {
    const aExpired = a.expiresAt ? a.expiresAt.getTime() <= nowMs : false;
    const bExpired = b.expiresAt ? b.expiresAt.getTime() <= nowMs : false;
    if (aExpired !== bExpired) return aExpired ? 1 : -1;
    return b.temperature - a.temperature;
  });
}

export function getSafeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getMerchantDisplayName(rawUrl: string): string | null {
  const safe = getSafeExternalUrl(rawUrl);
  if (!safe) return null;
  const host = new URL(safe).hostname.toLowerCase().replace(/^www\./, "");
  return host || null;
}

export function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
