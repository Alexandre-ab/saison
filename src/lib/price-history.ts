import { stripThirdPartyTracking } from "@/lib/affiliate";

export const PRICE_HISTORY_WINDOW_DAYS = 30;
export const MIN_PRICE_POINTS_FOR_BADGE = 2;
/** Un flux synchronisé toutes les 6 h produit 120 relevés en 30 jours : le double laisse de la marge. */
export const MAX_PRICE_POINTS_READ = 240;

export interface PricePointRecord {
  priceCents: number;
  recordedAt: Date;
}

/**
 * - `insufficient` : moins de 2 relevés sur 30 jours, rien ne peut être affirmé ;
 * - `verified` : au moins 2 relevés et prix promo ≤ plus bas relevé, seul cas « Vrai prix » ;
 * - `not_lowest` : au moins 2 relevés, mais un prix plus bas a été relevé.
 */
export type PriceHistoryStatus = "insufficient" | "verified" | "not_lowest";

export const PRICE_BADGE_LABELS = {
  insufficient: "Historique insuffisant",
  verified: "Vrai prix",
  not_lowest: "Déjà vu moins cher",
} as const satisfies Record<PriceHistoryStatus, string>;

export interface PriceHistory {
  status: PriceHistoryStatus;
  badgeLabel: string;
  /** `null` sans aucun relevé sur 30 jours. */
  minPriceCents: number | null;
  maxPriceCents: number | null;
  pointsCount: number;
  /** Relevés des 30 derniers jours, du plus ancien au plus récent. */
  recentPoints: PricePointRecord[];
}

export function getPriceHistoryStart(now: Date): Date {
  return new Date(now.getTime() - PRICE_HISTORY_WINDOW_DAYS * 24 * 60 * 60 * 1000);
}

/** Clé commune aux relevés d'un même produit : identifiant du flux, sinon URL marchande nettoyée. */
export function buildPriceProductKey({
  externalId,
  shopUrl,
}: {
  externalId?: string | null;
  shopUrl: string;
}): string | null {
  const id = externalId?.trim();
  if (id) return `ext:${id.slice(0, 180)}`;

  const cleaned = stripThirdPartyTracking(shopUrl);
  if (!cleaned) return null;
  // `new URL` met déjà l'hôte en minuscules
  const url = new URL(cleaned);
  url.hash = "";
  return `url:${url.toString().slice(0, 240)}`;
}

/** Un relevé par produit : si un lot contient deux fois le même, seul le prix le plus bas est gardé. */
export function buildPricePoints(
  items: { externalId?: string | null; shopUrl: string; promoPriceCents: number }[],
  recordedAt: Date
): (PricePointRecord & { productKey: string })[] {
  const lowestByKey = new Map<string, number>();
  for (const item of items) {
    const key = buildPriceProductKey(item);
    if (!key) continue;
    lowestByKey.set(key, Math.min(item.promoPriceCents, lowestByKey.get(key) ?? Infinity));
  }
  return Array.from(lowestByKey, ([productKey, priceCents]) => ({
    productKey,
    priceCents,
    recordedAt,
  }));
}

export function evaluatePriceHistory(
  promoPriceCents: number,
  points: PricePointRecord[],
  now: Date = new Date()
): PriceHistory {
  const start = getPriceHistoryStart(now);
  const recentPoints = points
    .filter((point) => point.recordedAt >= start)
    .sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());
  const prices = recentPoints.map((point) => point.priceCents);
  const minPriceCents = prices.length ? Math.min(...prices) : null;
  const maxPriceCents = prices.length ? Math.max(...prices) : null;

  let status: PriceHistoryStatus = "insufficient";
  if (minPriceCents !== null && prices.length >= MIN_PRICE_POINTS_FOR_BADGE) {
    status = promoPriceCents <= minPriceCents ? "verified" : "not_lowest";
  }

  return {
    status,
    badgeLabel: PRICE_BADGE_LABELS[status],
    minPriceCents,
    maxPriceCents,
    pointsCount: recentPoints.length,
    recentPoints,
  };
}

export interface SparklinePoint {
  x: number;
  y: number;
}

/** Coordonnées SVG des relevés (triés) : abscisse proportionnelle au temps, prix élevé en haut. */
export function computeSparklinePoints(
  recentPoints: PricePointRecord[],
  width: number,
  height: number,
  padding: number
): SparklinePoint[] {
  if (recentPoints.length === 0) return [];
  const times = recentPoints.map((point) => point.recordedAt.getTime());
  const prices = recentPoints.map((point) => point.priceCents);
  /** Valeurs toutes identiques : tout est centré, sans division par zéro. */
  const scale = (values: number[], size: number) => {
    const min = Math.min(...values);
    const range = Math.max(...values) - min;
    return (value: number) =>
      range === 0 ? size / 2 : padding + ((value - min) / range) * (size - 2 * padding);
  };
  const scaleX = scale(times, width);
  const scaleY = scale(prices, height);
  const round = (value: number) => Math.round(value * 100) / 100;

  return recentPoints.map((point) => ({
    x: round(scaleX(point.recordedAt.getTime())),
    y: round(height - scaleY(point.priceCents)),
  }));
}
