import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildPricePoints,
  buildPriceProductKey,
  computeSparklinePoints,
  evaluatePriceHistory,
  getPriceHistoryStart,
} from "./price-history";
import { createTestDb } from "./test-db";

const NOW = new Date("2026-12-23T10:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const point = (priceCents: number, daysAgo: number) => ({
  priceCents,
  recordedAt: new Date(NOW.getTime() - daysAgo * DAY_MS),
});

describe("buildPriceProductKey", () => {
  const shopUrl = "https://Shop.Example/Produit?color=noir&utm_source=x&gclid=1#avis";

  it("privilégie l'identifiant du flux, nettoyé et borné", () => {
    expect(buildPriceProductKey({ externalId: "  awin:1:42 ", shopUrl })).toBe("ext:awin:1:42");
    expect(buildPriceProductKey({ externalId: "a".repeat(300), shopUrl })).toBe(
      `ext:${"a".repeat(180)}`
    );
  });

  it("se rabat sur l'URL sans pistage ni ancre, hôte en minuscules", () => {
    const expected = "url:https://shop.example/Produit?color=noir";
    expect(buildPriceProductKey({ shopUrl })).toBe(expected);
    expect(buildPriceProductKey({ externalId: null, shopUrl })).toBe(expected);
    expect(buildPriceProductKey({ externalId: "   ", shopUrl })).toBe(expected);
    const long = buildPriceProductKey({ shopUrl: `https://shop.example/${"a".repeat(400)}` });
    expect(long).toHaveLength("url:".length + 240);
  });

  it("refuse une URL invalide ou non http(s)", () => {
    expect(buildPriceProductKey({ shopUrl: "pas une url" })).toBeNull();
    expect(buildPriceProductKey({ shopUrl: "javascript:alert(1)" })).toBeNull();
  });
});

describe("buildPricePoints", () => {
  it("garde un relevé par produit, au prix le plus bas, et ignore les URL invalides", () => {
    const shopUrl = "https://shop.example/p";
    expect(
      buildPricePoints(
        [
          { externalId: "a", shopUrl, promoPriceCents: 9000 },
          { externalId: "a", shopUrl, promoPriceCents: 8000 },
          { shopUrl, promoPriceCents: 7000 },
          { shopUrl: "invalide", promoPriceCents: 1 },
        ],
        NOW
      )
    ).toEqual([
      { productKey: "ext:a", priceCents: 8000, recordedAt: NOW },
      { productKey: `url:${shopUrl}`, priceCents: 7000, recordedAt: NOW },
    ]);
  });
});

describe("evaluatePriceHistory", () => {
  it("ne dit jamais « Vrai prix » avec moins de 2 relevés", () => {
    expect(evaluatePriceHistory(5000, [], NOW)).toEqual({
      status: "insufficient",
      badgeLabel: "Historique insuffisant",
      minPriceCents: null,
      maxPriceCents: null,
      pointsCount: 0,
      recentPoints: [],
    });
    expect(evaluatePriceHistory(1, [point(9000, 1)], NOW)).toMatchObject({
      status: "insufficient",
      badgeLabel: "Historique insuffisant",
      minPriceCents: 9000,
      pointsCount: 1,
    });
  });

  it("exclut les relevés de plus de 30 jours, limite incluse", () => {
    expect(evaluatePriceHistory(5000, [point(5000, 1), point(6000, 30.01)], NOW).status).toBe(
      "insufficient"
    );
    expect(evaluatePriceHistory(5000, [point(5000, 1), point(6000, 30)], NOW).status).toBe(
      "verified"
    );
    // Un prix plus bas mais trop ancien ne compte plus
    expect(
      evaluatePriceHistory(5000, [point(5000, 1), point(6000, 2), point(1000, 31)], NOW)
    ).toMatchObject({ status: "verified", minPriceCents: 5000, pointsCount: 2 });
  });

  it.each([4999, 5000])("affiche « Vrai prix » pour %i ≤ plus bas relevé", (promo) => {
    expect(evaluatePriceHistory(promo, [point(5000, 1), point(7000, 5)], NOW)).toMatchObject({
      status: "verified",
      badgeLabel: "Vrai prix",
      minPriceCents: 5000,
      maxPriceCents: 7000,
    });
  });

  it("signale un prix déjà vu moins cher", () => {
    expect(evaluatePriceHistory(5001, [point(5000, 1), point(7000, 5)], NOW)).toMatchObject({
      status: "not_lowest",
      badgeLabel: "Déjà vu moins cher",
      minPriceCents: 5000,
    });
  });

  it("trie les relevés sans modifier le tableau reçu", () => {
    const points = [point(1, 1), point(3, 3), point(2, 2)];
    const { recentPoints } = evaluatePriceHistory(1, points, NOW);
    expect(recentPoints.map((p) => p.priceCents)).toEqual([3, 2, 1]);
    expect(points.map((p) => p.priceCents)).toEqual([1, 3, 2]);
  });
});

describe("computeSparklinePoints", () => {
  it("place les relevés selon le temps, prix élevé en haut", () => {
    expect(
      computeSparklinePoints([point(10000, 10), point(7500, 9), point(5000, 0)], 120, 60, 10)
    ).toEqual([
      { x: 10, y: 10 },
      { x: 20, y: 30 },
      { x: 110, y: 50 },
    ]);
  });

  it("reste fini avec des prix ou des dates identiques", () => {
    expect(computeSparklinePoints([point(5000, 2), point(5000, 0)], 120, 60, 10)).toEqual([
      { x: 10, y: 30 },
      { x: 110, y: 30 },
    ]);
    expect(computeSparklinePoints([point(5000, 1), point(5000, 1)], 120, 60, 10)).toEqual([
      { x: 60, y: 30 },
      { x: 60, y: 30 },
    ]);
    expect(computeSparklinePoints([], 120, 60, 10)).toEqual([]);
  });
});

describe("PricePoint sur une vraie base SQLite", () => {
  let db: ReturnType<typeof createTestDb>;
  beforeAll(() => {
    db = createTestDb();
  });
  afterAll(() => db.cleanup());

  it("enregistre les lots puis relit la fenêtre de 30 jours d'un seul produit", async () => {
    const item = { externalId: "awin:1:42", shopUrl: "https://shop.example/p" };
    const imports: [number, number][] = [[1000, 40], [9000, 20], [8000, 0]];
    for (const [promoPriceCents, daysAgo] of imports) {
      await db.prisma.pricePoint.createMany({
        data: buildPricePoints(
          [
            { ...item, promoPriceCents },
            { ...item, externalId: "awin:1:43", promoPriceCents: 100 },
          ],
          point(0, daysAgo).recordedAt
        ),
      });
    }
    const points = await db.prisma.pricePoint.findMany({
      where: {
        productKey: buildPriceProductKey(item)!,
        recordedAt: { gte: getPriceHistoryStart(NOW) },
      },
      orderBy: { recordedAt: "desc" },
      select: { priceCents: true, recordedAt: true },
    });
    expect(evaluatePriceHistory(8000, points, NOW)).toMatchObject({
      status: "verified",
      minPriceCents: 8000,
      maxPriceCents: 9000,
      pointsCount: 2,
    });
  });
});
