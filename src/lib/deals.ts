export const CATEGORIES = [
  { value: "sneakers", label: "Sneakers" },
  { value: "streetwear", label: "Streetwear" },
  { value: "luxe", label: "Luxe" },
  { value: "sport", label: "Sport" },
  { value: "accessoires", label: "Accessoires" },
] as const;

export type CategoryValue = (typeof CATEGORIES)[number]["value"];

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

export interface TemperatureTier {
  emoji: string;
  label: string;
  tone: TemperatureTone;
  fillRatio: number;
}

export function getTemperatureTier(score: number): TemperatureTier {
  if (score >= 25) {
    return { emoji: "🔥", label: "Pépite", tone: "hot", fillRatio: 1 };
  }
  if (score >= 10) {
    return { emoji: "🔥", label: "Très chaud", tone: "warm", fillRatio: 0.68 };
  }
  if (score >= 1) {
    return { emoji: "🔥", label: "Chaud", tone: "mild", fillRatio: 0.35 };
  }
  if (score === 0) {
    return { emoji: "✨", label: "Nouveau", tone: "neutral", fillRatio: 0 };
  }
  return { emoji: "❄️", label: "Froid", tone: "cold", fillRatio: 0.65 };
}

export interface ExpirationInfo {
  isExpired: boolean;
  label: string | null;
}

export function getExpirationInfo(
  expiresAt: Date | null,
  now: Date = new Date()
): ExpirationInfo {
  if (!expiresAt) {
    return { isExpired: false, label: null };
  }

  const diffMs = expiresAt.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { isExpired: true, label: "Expiré" };
  }

  const hours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hours < 24) {
    return { isExpired: false, label: `${hours} h restantes` };
  }

  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return {
    isExpired: false,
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
