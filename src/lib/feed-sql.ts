import type { Prisma, PrismaClient } from "@prisma/client";
import { FEED_PAGE_SIZE, type FeedFilters, type SortOption } from "@/lib/feed-filters";
import { type VoteValue } from "@/lib/vote-schemas";

export const dealCardSelect = {
  id: true,
  title: true,
  brand: true,
  category: true,
  language: true,
  sizes: true,
  originalPriceCents: true,
  promoPriceCents: true,
  lowestPrice30dCents: true,
  promoCode: true,
  shopUrl: true,
  imageUrl: true,
  expiresAt: true,
  temperature: true,
  createdAt: true,
  _count: { select: { comments: true } },
} as const satisfies Prisma.DealSelect;

export type FeedDeal = Prisma.DealGetPayload<{ select: typeof dealCardSelect }>;

/** Position dans le fil : phase de tri (actifs, sans date, expirés…) + dernière offre vue. */
export interface FeedCursor {
  phase: number;
  id: string;
}

const MAX_PHASE = 2;
const MAX_CURSOR_ID_LENGTH = 64;

export function encodeFeedCursor(cursor: FeedCursor): string {
  return `${cursor.phase}:${cursor.id}`;
}

export function parseFeedCursor(raw: string | null | undefined): FeedCursor | null {
  const match = raw ? /^(\d):([A-Za-z0-9_-]+)$/.exec(raw) : null;
  if (!match) return null;
  const phase = Number(match[1]);
  const id = match[2]!;
  if (phase > MAX_PHASE || id.length > MAX_CURSOR_ID_LENGTH) return null;
  return { phase, id };
}

// D1 refuse les motifs LIKE de plus de 50 octets, « % » de début et de fin compris
const MAX_LIKE_TERM_BYTES = 48;

function toLikeTerm(value: string): string {
  const encoder = new TextEncoder();
  const chars = Array.from(value);
  while (encoder.encode(chars.join("")).length > MAX_LIKE_TERM_BYTES) chars.pop();
  return chars.join("");
}

// Tailles stockées en tableau JSON : on cherche la valeur entre guillemets (match exact)
function hasSize(size: string): Prisma.DealWhereInput {
  return { sizes: { contains: toLikeTerm(JSON.stringify(size)) } };
}

/** `mySizes` : tailles du profil à appliquer (voir `resolveEffectiveUserSizes`). */
export function buildDealBaseWhere(
  filters: FeedFilters,
  mySizes: readonly string[] = []
): Prisma.DealWhereInput {
  const where: Prisma.DealWhereInput = { status: "published" };
  if (filters.category) where.category = filters.category;
  if (filters.brand) where.brand = filters.brand;
  if (filters.size) Object.assign(where, hasSize(filters.size));
  // Dans AND : `where.OR` est réservé à la recherche texte
  if (mySizes.length > 0) where.AND = [{ OR: mySizes.map(hasSize) }];
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.promoPriceCents = {
      ...(filters.minPrice !== undefined ? { gte: Math.round(filters.minPrice * 100) } : {}),
      ...(filters.maxPrice !== undefined ? { lte: Math.round(filters.maxPrice * 100) } : {}),
    };
  }
  if (filters.q) {
    const q = toLikeTerm(filters.q);
    where.OR = [
      { title: { contains: q } },
      { brand: { contains: q } },
      { category: { contains: q } },
      { promoCode: { contains: q } },
    ];
  }
  return where;
}

export interface FeedPhaseSpec {
  where: Prisma.DealWhereInput;
  orderBy: Prisma.DealOrderByWithRelationInput[];
}

/** Phases successives du fil : chaque phase n'a jamais de NULL dans ses colonnes de tri. */
export function getFeedPhaseSpecs(sort: SortOption, now: Date): FeedPhaseSpec[] {
  const active: Prisma.DealWhereInput = { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
  const expired: Prisma.DealWhereInput = { expiresAt: { lte: now } };

  if (sort === "expiring") {
    const bySoonest: Prisma.DealOrderByWithRelationInput[] = [
      { expiresAt: "asc" },
      { temperature: "desc" },
      { id: "desc" },
    ];
    return [
      { where: { expiresAt: { gt: now } }, orderBy: bySoonest },
      {
        where: { expiresAt: null },
        orderBy: [{ temperature: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      },
      { where: expired, orderBy: bySoonest },
    ];
  }

  const orderBy: Prisma.DealOrderByWithRelationInput[] =
    sort === "new"
      ? [{ createdAt: "desc" }, { id: "desc" }]
      : [{ hotScore: "desc" }, { createdAt: "desc" }, { id: "desc" }];
  return [
    { where: active, orderBy },
    { where: expired, orderBy },
  ];
}

export interface FeedPage {
  deals: FeedDeal[];
  nextCursor: string | null;
}

export async function queryFeedDealsPage(
  prisma: Pick<PrismaClient, "deal">,
  filters: FeedFilters,
  {
    cursor = null,
    limit = FEED_PAGE_SIZE,
    now = new Date(),
    mySizes = [],
  }: {
    cursor?: FeedCursor | null;
    limit?: number;
    now?: Date;
    mySizes?: readonly string[];
  } = {}
): Promise<FeedPage> {
  const baseWhere = buildDealBaseWhere(filters, mySizes);
  const phases = getFeedPhaseSpecs(filters.sort, now);
  const whereFor = (phase: number): Prisma.DealWhereInput => ({
    AND: [baseWhere, phases[phase]!.where],
  });
  const deals: FeedDeal[] = [];

  // Curseur au-delà de la dernière phase de ce tri : boucle ignorée, page vide
  for (let phase = cursor?.phase ?? 0; phase < phases.length; phase++) {
    const remaining = limit - deals.length;
    const useCursor = cursor !== null && phase === cursor.phase;
    const rows = await prisma.deal.findMany({
      where: whereFor(phase),
      orderBy: phases[phase]!.orderBy,
      take: remaining + 1,
      ...(useCursor ? { cursor: { id: cursor.id }, skip: 1 } : {}),
      select: dealCardSelect,
    });

    if (rows.length > remaining) {
      deals.push(...rows.slice(0, remaining));
      return { deals, nextCursor: encodeFeedCursor({ phase, id: deals.at(-1)!.id }) };
    }
    deals.push(...rows);
    if (deals.length < limit) continue;

    // Page pile remplie à la frontière d'une phase : reste-t-il des offres plus loin ?
    for (let next = phase + 1; next < phases.length; next++) {
      const probe = await prisma.deal.findMany({
        where: whereFor(next),
        take: 1,
        select: { id: true },
      });
      if (probe.length > 0) {
        return { deals, nextCursor: encodeFeedCursor({ phase, id: deals.at(-1)!.id }) };
      }
    }
    break;
  }

  return { deals, nextCursor: null };
}

/** Offre et page au format JSON, partagées entre la page d'accueil, `GET /api/deals` et le client. */
export type SerializedFeedDeal = Omit<FeedDeal, "expiresAt" | "createdAt"> & {
  expiresAt: string | null;
  createdAt: string;
};

export interface SerializedFeedPage {
  deals: SerializedFeedDeal[];
  nextCursor: string | null;
  favoriteIds: string[];
  userVotes: Record<string, VoteValue>;
  now: string;
}

export function serializeFeedPage(
  page: FeedPage & {
    favoriteIds: ReadonlySet<string>;
    userVotes: ReadonlyMap<string, VoteValue>;
    now: Date;
  }
): SerializedFeedPage {
  const ids = new Set(page.deals.map((deal) => deal.id));
  return {
    deals: page.deals.map((deal) => ({
      ...deal,
      expiresAt: deal.expiresAt?.toISOString() ?? null,
      createdAt: deal.createdAt.toISOString(),
    })),
    nextCursor: page.nextCursor,
    favoriteIds: Array.from(page.favoriteIds).filter((id) => ids.has(id)),
    userVotes: Object.fromEntries(Array.from(page.userVotes).filter(([id]) => ids.has(id))),
    now: page.now.toISOString(),
  };
}
