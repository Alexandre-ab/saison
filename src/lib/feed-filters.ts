import { z } from "zod";
import {
  parseCategoryFilter,
  parseSizes,
  type CategoryValue,
} from "@/lib/deals";

export const SORT_OPTIONS = [
  { value: "hot", label: "Tendances" },
  { value: "new", label: "Nouveaux" },
  { value: "expiring", label: "Expire bientôt" },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]["value"];

export type ViewMode = "grid" | "list";

export const FEED_PAGE_SIZE = 24;

const sortSchema = z.enum(["hot", "new", "expiring"]);
const viewSchema = z.enum(["grid", "list"]);

export interface FeedFilters {
  sort: SortOption;
  view: ViewMode;
  page: number;
  category?: CategoryValue;
  brand?: string;
  size?: string;
  /** `false` (`?mySizes=0`) désactive le filtre automatique sur les tailles du profil. */
  mySizes?: boolean;
  minPrice?: number;
  maxPrice?: number;
  q?: string;
}

type SearchParamValue = string | string[] | undefined;

export interface RawFeedSearchParams {
  sort?: SearchParamValue;
  view?: SearchParamValue;
  page?: SearchParamValue;
  category?: SearchParamValue;
  brand?: SearchParamValue;
  size?: SearchParamValue;
  mySizes?: SearchParamValue;
  minPrice?: SearchParamValue;
  maxPrice?: SearchParamValue;
  q?: SearchParamValue;
}

function firstParam(raw: SearchParamValue): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

function parsePage(raw: SearchParamValue): number {
  const value = firstParam(raw)?.trim();
  if (!value || !/^\d+$/.test(value)) return 1;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(1000, parsed);
}

export function parseOptionalPrice(raw: SearchParamValue): number | undefined {
  const value = firstParam(raw);
  if (!value || !value.trim()) return undefined;
  const num = Number(value.replace(",", "."));
  if (!Number.isFinite(num) || num < 0 || num > 100000) return undefined;
  return Math.round(num * 100) / 100;
}

function parseOptionalText(raw: SearchParamValue, maxLen = 80): string | undefined {
  const cleaned = firstParam(raw)?.trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, maxLen);
}

export function parseFeedFilters(params: RawFeedSearchParams): FeedFilters {
  const sortResult = sortSchema.safeParse(firstParam(params.sort));
  const sort: SortOption = sortResult.success ? sortResult.data : "hot";

  const viewResult = viewSchema.safeParse(firstParam(params.view));
  const view: ViewMode = viewResult.success ? viewResult.data : "grid";

  let minPrice = parseOptionalPrice(params.minPrice);
  let maxPrice = parseOptionalPrice(params.maxPrice);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  return {
    sort,
    view,
    page: parsePage(params.page),
    category: parseCategoryFilter(firstParam(params.category)),
    brand: parseOptionalText(params.brand, 60),
    size: parseOptionalText(params.size, 20),
    mySizes: firstParam(params.mySizes) === "0" ? false : undefined,
    minPrice,
    maxPrice,
    q: parseOptionalText(params.q, 80),
  };
}

export function buildFeedHref(
  filters: Partial<FeedFilters>,
  overrides: Partial<FeedFilters> = {}
): string {
  const resetsPage =
    "sort" in overrides ||
    "category" in overrides ||
    "brand" in overrides ||
    "size" in overrides ||
    "mySizes" in overrides ||
    "minPrice" in overrides ||
    "maxPrice" in overrides ||
    "q" in overrides;

  const rawPage =
    "page" in overrides
      ? overrides.page ?? 1
      : resetsPage
        ? 1
        : filters.page ?? 1;
  const page = Math.max(1, Math.min(1000, Math.floor(rawPage)));

  const merged: FeedFilters = {
    sort: overrides.sort ?? filters.sort ?? "hot",
    view: overrides.view ?? filters.view ?? "grid",
    page,
    category: "category" in overrides ? overrides.category : filters.category,
    brand: "brand" in overrides ? overrides.brand : filters.brand,
    size: "size" in overrides ? overrides.size : filters.size,
    mySizes: "mySizes" in overrides ? overrides.mySizes : filters.mySizes,
    minPrice: "minPrice" in overrides ? overrides.minPrice : filters.minPrice,
    maxPrice: "maxPrice" in overrides ? overrides.maxPrice : filters.maxPrice,
    q: "q" in overrides ? overrides.q : filters.q,
  };

  const query = new URLSearchParams();
  if (merged.sort !== "hot") query.set("sort", merged.sort);
  if (merged.view !== "grid") query.set("view", merged.view);
  if (merged.category) query.set("category", merged.category);
  if (merged.brand) query.set("brand", merged.brand);
  if (merged.size) query.set("size", merged.size);
  if (merged.mySizes === false) query.set("mySizes", "0");
  if (merged.minPrice !== undefined) query.set("minPrice", String(merged.minPrice));
  if (merged.maxPrice !== undefined) query.set("maxPrice", String(merged.maxPrice));
  if (merged.q) query.set("q", merged.q);
  if (merged.page > 1) query.set("page", String(merged.page));

  const qs = query.toString();
  return qs ? `/?${qs}` : "/";
}

export function hasActiveFeedFilters(filters: FeedFilters): boolean {
  return Boolean(
    filters.category ||
      filters.brand ||
      filters.size ||
      filters.minPrice !== undefined ||
      filters.maxPrice !== undefined ||
      filters.q
  );
}

export function paginateDeals<T>(
  deals: T[],
  page: number,
  pageSize = FEED_PAGE_SIZE
): {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalCount: number;
} {
  const totalCount = deals.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const start = (currentPage - 1) * pageSize;
  return {
    items: deals.slice(start, start + pageSize),
    currentPage,
    totalPages,
    totalCount,
  };
}

export function countActiveSecondaryFilters(filters: FeedFilters): number {
  let count = 0;
  if (filters.brand) count += 1;
  if (filters.size) count += 1;
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) count += 1;
  return count;
}

export interface FilterableDeal {
  title: string;
  brand: string;
  category: string;
  sizes: string;
  promoPriceCents: number;
  promoCode: string | null;
  temperature: number;
  expiresAt: Date | null;
  createdAt: Date;
}

/** Sans accents ni majuscules, pour comparer des textes saisis à la main. */
export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function filterFeedDeals<T extends FilterableDeal>(
  deals: T[],
  filters: FeedFilters
): T[] {
  const brandNorm = filters.brand ? normalize(filters.brand) : null;
  const queryNorm = filters.q ? normalize(filters.q) : null;
  const minCents =
    filters.minPrice !== undefined ? Math.round(filters.minPrice * 100) : null;
  const maxCents =
    filters.maxPrice !== undefined ? Math.round(filters.maxPrice * 100) : null;

  return deals.filter((deal) => {
    if (filters.category && deal.category !== filters.category) return false;
    if (brandNorm && normalize(deal.brand) !== brandNorm) return false;
    if (minCents !== null && deal.promoPriceCents < minCents) return false;
    if (maxCents !== null && deal.promoPriceCents > maxCents) return false;

    if (filters.size) {
      const sizes = parseSizes(deal.sizes);
      if (!sizes.includes(filters.size)) return false;
    }

    if (queryNorm) {
      const haystack = normalize(
        `${deal.title} ${deal.brand} ${deal.category} ${deal.promoCode ?? ""}`
      );
      if (!haystack.includes(queryNorm)) return false;
    }

    return true;
  });
}

/** Température pondérée par la fraîcheur (tri « Tendances »), stockée dans `Deal.hotScore`. */
export function computeHotScore(
  temperature: number,
  createdAt: Date,
  nowMs = Date.now()
): number {
  const ageHours = Math.max(0, (nowMs - createdAt.getTime()) / (60 * 60 * 1000));
  return temperature / Math.pow(ageHours + 2, 0.35);
}

export function sortFeedDeals<
  T extends { expiresAt: Date | null; temperature: number; createdAt: Date },
>(deals: T[], sort: SortOption, now: Date): T[] {
  const nowMs = now.getTime();

  return [...deals].sort((a, b) => {
    const aExpired = a.expiresAt ? a.expiresAt.getTime() <= nowMs : false;
    const bExpired = b.expiresAt ? b.expiresAt.getTime() <= nowMs : false;
    if (aExpired !== bExpired) return aExpired ? 1 : -1;

    if (sort === "new") {
      return b.createdAt.getTime() - a.createdAt.getTime();
    }

    if (sort === "expiring") {
      const aTime = a.expiresAt ? a.expiresAt.getTime() : Number.POSITIVE_INFINITY;
      const bTime = b.expiresAt ? b.expiresAt.getTime() : Number.POSITIVE_INFINITY;
      if (aTime !== bTime) return aTime - bTime;
      return b.temperature - a.temperature;
    }

    const scoreDiff =
      computeHotScore(b.temperature, b.createdAt, nowMs) -
      computeHotScore(a.temperature, a.createdAt, nowMs);
    if (Math.abs(scoreDiff) > 0.0001) return scoreDiff;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
}
