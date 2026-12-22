import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  computeHotScore,
  FEED_PAGE_SIZE,
  SORT_OPTIONS,
  sortFeedDeals,
  type FeedFilters,
  type SortOption,
} from "./feed-filters";
import {
  buildDealBaseWhere,
  encodeFeedCursor,
  parseFeedCursor,
  queryFeedDealsPage,
} from "./feed-sql";
import { createTestDb } from "./test-db";

function makeFilters(overrides: Partial<FeedFilters> = {}): FeedFilters {
  return { sort: "hot", view: "grid", page: 1, ...overrides };
}

describe("encodeFeedCursor & parseFeedCursor", () => {
  it("relit exactement ce qui a été encodé, pour chaque phase", () => {
    expect(encodeFeedCursor({ phase: 1, id: "cm4_a-B9" })).toBe("1:cm4_a-B9");
    for (const phase of [0, 1, 2]) {
      const cursor = { phase, id: "cm4_a-B9" };
      expect(parseFeedCursor(encodeFeedCursor(cursor))).toEqual(cursor);
    }
  });

  it("refuse les curseurs absents ou mal formés", () => {
    const invalid = [
      null, undefined, "", "abc", ":abc", "0:", "0", "-1:abc", "10:abc", "a:abc",
      "0:a b", "0:a:b", "0:a'b", "0:é", " 0:abc", "0:abc\n",
    ];
    for (const raw of invalid) {
      expect(parseFeedCursor(raw), JSON.stringify(raw)).toBeNull();
    }
  });

  it("refuse une phase supérieure à 2", () => {
    expect(parseFeedCursor("2:abc")).toEqual({ phase: 2, id: "abc" });
    expect(parseFeedCursor("3:abc")).toBeNull();
    expect(parseFeedCursor("9:abc")).toBeNull();
  });

  it("refuse un id de plus de 64 caractères", () => {
    expect(parseFeedCursor(`0:${"a".repeat(64)}`)).toEqual({ phase: 0, id: "a".repeat(64) });
    expect(parseFeedCursor(`0:${"a".repeat(65)}`)).toBeNull();
  });
});

describe("buildDealBaseWhere", () => {
  it("se limite aux offres publiées sans filtre", () => {
    expect(buildDealBaseWhere(makeFilters())).toEqual({ status: "published" });
  });

  it("filtre par catégorie, marque et taille JSON exacte", () => {
    expect(
      buildDealBaseWhere(makeFilters({ category: "sneakers", brand: "Kova Studio", size: "42" }))
    ).toEqual({
      status: "published",
      category: "sneakers",
      brand: "Kova Studio",
      sizes: { contains: '"42"' },
    });
  });

  it("cherche l'une des tailles du profil, sans écraser la recherche texte", () => {
    const where = buildDealBaseWhere(makeFilters({ q: "runner" }), ["42", "M"]);
    expect(where.AND).toEqual([
      { OR: [{ sizes: { contains: '"42"' } }, { sizes: { contains: '"M"' } }] },
    ]);
    expect(where.OR).toHaveLength(4);
    expect(buildDealBaseWhere(makeFilters(), [])).toEqual({ status: "published" });
  });

  it("convertit les bornes de prix en centimes, y compris 0", () => {
    const priceWhere = (filters: Partial<FeedFilters>) =>
      buildDealBaseWhere(makeFilters(filters)).promoPriceCents;
    expect(priceWhere({ minPrice: 0 })).toEqual({ gte: 0 });
    expect(priceWhere({ maxPrice: 19.99 })).toEqual({ lte: 1999 });
    expect(priceWhere({ minPrice: 50, maxPrice: 120.5 })).toEqual({ gte: 5000, lte: 12050 });
  });

  it("cherche q dans le titre, la marque, la catégorie et le code promo", () => {
    expect(buildDealBaseWhere(makeFilters({ q: "runner" })).OR).toEqual([
      { title: { contains: "runner" } },
      { brand: { contains: "runner" } },
      { category: { contains: "runner" } },
      { promoCode: { contains: "runner" } },
    ]);
  });

  it.each([
    ["ASCII à la limite", "a".repeat(48), "a".repeat(48)],
    ["ASCII trop long", "a".repeat(49), "a".repeat(48)],
    ["2 octets", "é".repeat(30), "é".repeat(24)],
    ["2 octets à cheval sur la limite", `a${"é".repeat(30)}`, `a${"é".repeat(23)}`],
    ["4 octets à cheval sur la limite", `a${"🔥".repeat(15)}`, `a${"🔥".repeat(11)}`],
  ])("tronque q à 48 octets sans couper de caractère : %s", (_label, q, expected) => {
    expect(Buffer.byteLength(expected)).toBeLessThanOrEqual(48);
    expect(buildDealBaseWhere(makeFilters({ q })).OR).toContainEqual({
      title: { contains: expected },
    });
  });
});

const NOW = new Date("2026-12-15T12:00:00Z");
const MINUTE_MS = 60 * 1000;

const ACTIVE_DATED = 24;
const ACTIVE_UNDATED = 14;
const DEAL_COUNT = 50;

/**
 * 50 offres déterministes : 24 actives datées, 14 actives sans date, 12 expirées.
 * Les multiplicateurs sont premiers avec leur modulo : températures et dates toutes distinctes,
 * et dans un ordre sans rapport avec celui des id.
 */
const fixtures = Array.from({ length: DEAL_COUNT }, (_, i) => {
  const temperature = ((i * 37) % 101) - 30;
  const createdAt = new Date(NOW.getTime() - (((i * 29) % 53) * 97 + 5) * MINUTE_MS);
  let expiresAt: Date | null = null;
  if (i < ACTIVE_DATED) {
    expiresAt = new Date(NOW.getTime() + (((i * 7) % 25) * 60 + 1) * MINUTE_MS);
  } else if (i >= ACTIVE_DATED + ACTIVE_UNDATED) {
    // La 1re offre expirée l'est pile à l'instant NOW
    const rank = i - ACTIVE_DATED - ACTIVE_UNDATED;
    expiresAt = new Date(NOW.getTime() - ((rank * 5) % 12) * 60 * MINUTE_MS);
  }
  return {
    id: `deal-${String((i * 17) % DEAL_COUNT).padStart(2, "0")}`,
    title: `Offre ${i}`,
    brand: "Kova Studio",
    category: "sneakers",
    sizes: JSON.stringify(i % 2 === 0 ? ["41", "42"] : ["42.5", "142"]),
    originalPriceCents: 20000,
    promoPriceCents: 10000 + i,
    lowestPrice30dCents: i % 2 === 0 ? 15000 + i : null,
    shopUrl: "https://example.com/offre",
    imageUrl: "/deals/test.webp",
    temperature,
    hotScore: computeHotScore(temperature, createdAt, NOW.getTime()),
    createdAt,
    expiresAt,
    authorId: "author",
  };
});

describe("queryFeedDealsPage sur une vraie base SQLite", () => {
  let db: ReturnType<typeof createTestDb>;

  beforeAll(async () => {
    db = createTestDb();
    await db.prisma.user.create({
      data: { id: "author", name: "Test", email: "test@example.com", passwordHash: "x" },
    });
    await db.prisma.deal.createMany({ data: fixtures });
  });

  afterAll(() => db?.cleanup());

  async function readAllPages(filters: FeedFilters, mySizes: string[] = []) {
    const pages: string[][] = [];
    let cursor: string | null = null;
    do {
      const page = await queryFeedDealsPage(db.prisma, filters, {
        cursor: parseFeedCursor(cursor),
        limit: FEED_PAGE_SIZE,
        now: NOW,
        mySizes,
      });
      pages.push(page.deals.map((deal) => deal.id));
      cursor = page.nextCursor;
      // Un curseur qui n'avance pas ne doit pas bloquer les tests
    } while (cursor !== null && pages.length < 10);
    expect(cursor).toBeNull();
    return pages;
  }

  function expectedIds(sort: SortOption, deals = fixtures) {
    return sortFeedDeals(deals, sort, NOW).map((deal) => deal.id);
  }

  it("part d'un jeu de 50 offres sans ex æquo", () => {
    expect(fixtures).toHaveLength(50);
    expect(new Set(fixtures.map((deal) => deal.id)).size).toBe(50);
    expect(new Set(fixtures.map((deal) => deal.temperature)).size).toBe(50);
    expect(new Set(fixtures.map((deal) => deal.createdAt.getTime())).size).toBe(50);
    const expirations = fixtures.flatMap((deal) => deal.expiresAt?.getTime() ?? []);
    expect(new Set(expirations).size).toBe(expirations.length);

    // sortFeedDeals considère deux scores à moins de 0,0001 près comme ex æquo
    const scores = fixtures.map((deal) => deal.hotScore).sort((a, b) => a - b);
    const gaps = scores.slice(1).map((score, i) => score - scores[i]!);
    expect(Math.min(...gaps)).toBeGreaterThan(0.0001);
  });

  it.each(SORT_OPTIONS.map((option) => option.value))(
    "tri %s : même ordre que sortFeedDeals, sans doublon ni oubli",
    async (sort) => {
      const pages = await readAllPages(makeFilters({ sort }));
      const ids = pages.flat();
      expect(pages.map((page) => page.length)).toEqual([24, 24, 2]);
      expect(new Set(ids).size).toBe(DEAL_COUNT);
      expect(ids).toEqual(expectedIds(sort));
    }
  );

  it("tri expiring : offres datées, puis sans date, puis expirées en fin de liste", async () => {
    const ids = (await readAllPages(makeFilters({ sort: "expiring" }))).flat();
    const byId = new Map(fixtures.map((deal) => [deal.id, deal]));
    const kinds = ids.map((id) => {
      const { expiresAt } = byId.get(id)!;
      if (!expiresAt) return "sans date";
      return expiresAt > NOW ? "datée" : "expirée";
    });
    expect(kinds).toEqual([
      ...Array(24).fill("datée"),
      ...Array(14).fill("sans date"),
      ...Array(12).fill("expirée"),
    ]);
  });

  it("renvoie le prix le plus bas sur 30 jours, renseigné ou non", async () => {
    const { deals } = await queryFeedDealsPage(db.prisma, makeFilters());
    const expected = new Map(fixtures.map((deal) => [deal.id, deal.lowestPrice30dCents]));
    expect(deals.map((deal) => deal.lowestPrice30dCents)).toEqual(
      deals.map((deal) => expected.get(deal.id))
    );
    expect(deals.some((deal) => deal.lowestPrice30dCents === null)).toBe(true);
    expect(deals.some((deal) => deal.lowestPrice30dCents !== null)).toBe(true);
  });

  it("filtre sur la taille exacte : « 42 » ne ramène ni « 42.5 » ni « 142 »", async () => {
    const ids = (await readAllPages(makeFilters({ size: "42" }))).flat();
    expect(ids).toEqual(expectedIds("hot", fixtures.filter((_, i) => i % 2 === 0)));
  });

  it("tailles du profil : même filtre sur toutes les pages et dans le total", async () => {
    const even = fixtures.filter((_, i) => i % 2 === 0);
    expect((await readAllPages(makeFilters(), ["42", "M"])).flat()).toEqual(expectedIds("hot", even));
    expect(await db.prisma.deal.count({ where: buildDealBaseWhere(makeFilters(), ["42", "M"]) })).toBe(
      even.length
    );

    const pages = await readAllPages(makeFilters(), ["42", "142"]);
    expect(pages.map((page) => page.length)).toEqual([24, 24, 2]);
    expect(pages.flat()).toEqual(expectedIds("hot"));
    expect(await readAllPages(makeFilters(), ["M"])).toEqual([[]]);
  });
});
