import type { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  CATEGORIES,
  formatPriceEur,
  getCategoryLabel,
  getExpirationInfo,
  parseSizes,
  SIZES_BY_CATEGORY,
  type CategoryValue,
} from "@/lib/deals";
import { normalize, type FeedFilters } from "@/lib/feed-filters";
import { ALL_USER_SIZES } from "@/lib/user-sizes";

export const ALERTS_PATH = "/profile/alertes";
export const MAX_ALERTS_PER_USER = 20;
export const MAX_ALERT_PRICE = 100_000;

/** Au plus un e-mail d'alerte par heure et par membre. */
export const ALERT_COOLDOWN_MS = 60 * 60 * 1000;

export const alertSelect = {
  id: true,
  keywords: true,
  category: true,
  brand: true,
  size: true,
  maxPriceCents: true,
  active: true,
  lastNotifiedAt: true,
  createdAt: true,
} satisfies Prisma.AlertSelect;

export type AlertItem = Prisma.AlertGetPayload<{ select: typeof alertSelect }>;

/** Champs d'une offre nécessaires à la correspondance et à l'e-mail. */
export const alertDealSelect = {
  id: true,
  title: true,
  brand: true,
  category: true,
  sizes: true,
  originalPriceCents: true,
  promoPriceCents: true,
  lowestPrice30dCents: true,
  expiresAt: true,
  status: true,
} satisfies Prisma.DealSelect;

export type AlertDeal = Prisma.DealGetPayload<{ select: typeof alertDealSelect }>;

export type AlertCriteria = Pick<
  AlertItem,
  "keywords" | "category" | "brand" | "size" | "maxPriceCents"
>;

// --- Validation ---

/** Champ facultatif : absent ou vide → `null`. */
const optionalText = (max: number, message: string) =>
  z
    .string("Critère invalide.")
    .trim()
    .max(max, message)
    .nullish()
    .transform((value) => value?.replace(/\s+/g, " ") || null);

const maxPriceField = z.preprocess(
  (value) => {
    if (value == null) return null;
    if (typeof value !== "string") return value;
    const raw = value.trim().replace(",", ".");
    return raw === "" ? null : Number(raw);
  },
  z
    .number("Prix maximum invalide.")
    .min(0.01, "Le prix maximum doit être d'au moins 0,01 €.")
    .max(MAX_ALERT_PRICE, "Le prix maximum semble trop élevé.")
    .nullable()
);

const isCategory = (value: string): value is CategoryValue =>
  CATEGORIES.some((category) => category.value === value);

export const createAlertSchema = z
  .object(
    {
      keywords: optionalText(80, "Les mots-clés ne doivent pas dépasser 80 caractères."),
      category: optionalText(20, "Catégorie inconnue.").refine(
        (value) => value === null || isCategory(value),
        "Catégorie inconnue."
      ),
      brand: optionalText(60, "La marque ne doit pas dépasser 60 caractères."),
      size: optionalText(20, "Taille inconnue.").refine(
        (value) => value === null || ALL_USER_SIZES.includes(value),
        "Taille inconnue."
      ),
      maxPrice: maxPriceField.optional(),
    },
    "Requête invalide."
  )
  .transform(({ maxPrice, ...criteria }) => ({
    ...criteria,
    maxPriceCents: maxPrice == null ? null : Math.round(maxPrice * 100),
  }))
  .refine((criteria) => Object.values(criteria).some((value) => value !== null), "Indique au moins un critère.")
  .refine(
    ({ category, size }) =>
      !category || !size || !isCategory(category) || SIZES_BY_CATEGORY[category].includes(size),
    "Cette taille n'existe pas dans cette catégorie."
  );

export const patchAlertSchema = z
  .strictObject(
    { active: z.boolean("Le statut actif doit être un booléen.").optional() },
    "Requête invalide."
  )
  .refine((data) => data.active !== undefined, "Aucune modification fournie.");

// --- Correspondance ---

export function matchesAlert(
  deal: Pick<AlertDeal, "title" | "brand" | "category" | "sizes" | "promoPriceCents">,
  alert: AlertCriteria & Pick<AlertItem, "active">
): boolean {
  if (!alert.active) return false;
  if (alert.category && deal.category !== alert.category) return false;
  if (alert.brand && normalize(deal.brand).trim() !== normalize(alert.brand).trim()) return false;
  if (alert.size && !parseSizes(deal.sizes).includes(alert.size)) return false;
  if (alert.maxPriceCents !== null && deal.promoPriceCents > alert.maxPriceCents) return false;
  if (alert.keywords) {
    const haystack = normalize(`${deal.title} ${deal.brand} ${deal.category}`);
    const words = normalize(alert.keywords).split(/\s+/).filter(Boolean);
    if (!words.every((word) => haystack.includes(word))) return false;
  }
  return true;
}

export interface AlertRecipient {
  name: string;
  email: string;
  emailVerifiedAt: Date | null;
}

export type AlertWithUser = AlertCriteria &
  Pick<AlertItem, "id" | "active" | "lastNotifiedAt"> & { userId: string; user: AlertRecipient };

export interface AlertDigest<D extends AlertDeal = AlertDeal> {
  user: AlertRecipient;
  deals: D[];
  alerts: AlertWithUser[];
}

/** Un seul récapitulatif par membre vérifié et hors délai d'une heure, sans offre en double. */
export function groupMatchedAlertsByUser<D extends AlertDeal>(
  deals: D[],
  alerts: AlertWithUser[],
  now: Date
): Map<string, AlertDigest<D>> {
  const openDeals = deals.filter(
    (deal) => deal.status === "published" && !getExpirationInfo(deal.expiresAt, now).isExpired
  );
  const cooldownStart = now.getTime() - ALERT_COOLDOWN_MS;
  const coolingDown = new Set(
    alerts
      .filter(({ lastNotifiedAt }) => lastNotifiedAt && lastNotifiedAt.getTime() > cooldownStart)
      .map(({ userId }) => userId)
  );

  const digests = new Map<string, AlertDigest<D>>();
  for (const alert of alerts) {
    if (!alert.user.emailVerifiedAt || coolingDown.has(alert.userId)) continue;
    const matched = openDeals.filter((deal) => matchesAlert(deal, alert));
    if (matched.length === 0) continue;

    const digest = digests.get(alert.userId) ?? { user: alert.user, deals: [], alerts: [] };
    digest.deals.push(...matched.filter((deal) => !digest.deals.includes(deal)));
    digest.alerts.push(alert);
    digests.set(alert.userId, digest);
  }
  return digests;
}

// --- Affichage ---

const UNIQUE_SIZE = "Taille unique";

/** Critères lisibles, ex. `["« 990v6 »", "Sneakers", "Taille 42", "≤ 150 €"]`. */
export function describeAlert(alert: AlertCriteria): string[] {
  return [
    alert.keywords && `« ${alert.keywords} »`,
    alert.category && getCategoryLabel(alert.category),
    alert.brand,
    alert.size && (alert.size === UNIQUE_SIZE ? alert.size : `Taille ${alert.size}`),
    alert.maxPriceCents !== null && `≤ ${formatPriceEur(alert.maxPriceCents)}`,
  ].filter((label): label is string => Boolean(label));
}

/** Lien vers le formulaire prérempli avec les filtres du fil, ou `null` si aucun n'est utilisable. */
export function buildAlertHref(
  filters: Pick<FeedFilters, "q" | "category" | "brand" | "size" | "maxPrice">
): string | null {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.category) query.set("category", filters.category);
  if (filters.brand) query.set("brand", filters.brand);
  if (filters.size) query.set("size", filters.size);
  if (filters.maxPrice) query.set("maxPrice", String(filters.maxPrice));
  return query.size > 0 ? `${ALERTS_PATH}?${query}` : null;
}
