import { describe, expect, it } from "vitest";
import {
  buildFeedHref,
  computeHotScore,
  filterFeedDeals,
  hasActiveFeedFilters,
  paginateDeals,
  parseFeedFilters,
  sortFeedDeals,
} from "./feed-filters";

const now = new Date("2026-12-15T12:00:00Z");

const sampleDeals = [
  {
    id: "runner",
    title: "Mesh Runner Cream",
    brand: "Kova Studio",
    category: "sneakers",
    sizes: JSON.stringify(["41", "42"]),
    promoPriceCents: 9900,
    promoCode: "DRIP20",
    temperature: 20,
    expiresAt: new Date("2026-12-17T12:00:00Z"),
    createdAt: new Date("2026-12-15T10:00:00Z"),
  },
  {
    id: "tote",
    title: "Cabas cuir grainé",
    brand: "Monolith",
    category: "accessoires",
    sizes: JSON.stringify(["Taille unique"]),
    promoPriceCents: 18200,
    promoCode: null,
    temperature: 10,
    expiresAt: new Date("2026-12-15T18:00:00Z"),
    createdAt: new Date("2026-12-15T11:30:00Z"),
  },
  {
    id: "expired",
    title: "Pull cachemire écru",
    brand: "Atelier Nord",
    category: "luxe",
    sizes: JSON.stringify(["M"]),
    promoPriceCents: 13900,
    promoCode: null,
    temperature: 40,
    expiresAt: new Date("2026-12-15T08:00:00Z"),
    createdAt: new Date("2026-12-14T12:00:00Z"),
  },
];

describe("parseFeedFilters & buildFeedHref", () => {
  it("normalise les paramètres et réordonne minPrice > maxPrice", () => {
    const parsed = parseFeedFilters({
      sort: "expiring",
      view: "grid",
      page: "1",
      category: "sneakers",
      minPrice: "150",
      maxPrice: "80",
      q: "  runner ",
    });

    expect(parsed).toEqual({
      sort: "expiring",
      view: "grid",
      page: 1,
      category: "sneakers",
      brand: undefined,
      size: undefined,
      minPrice: 80,
      maxPrice: 150,
      q: "runner",
    });

    expect(buildFeedHref(parsed)).toBe(
      "/?sort=expiring&category=sneakers&minPrice=80&maxPrice=150&q=runner"
    );
  });

  it("retombe sur hot si le tri est inconnu et gère les paramètres répétés", () => {
    expect(parseFeedFilters({ sort: "invalid" }).sort).toBe("hot");
    expect(parseFeedFilters({ q: ["sneakers", "hoodie"], minPrice: "-5" })).toMatchObject({
      q: "sneakers",
      minPrice: undefined,
    });
  });

  it("parse view et page avec leurs valeurs par défaut et leurs bornes", () => {
    expect(parseFeedFilters({}).view).toBe("grid");
    expect(parseFeedFilters({}).page).toBe(1);
    expect(parseFeedFilters({ view: "list" }).view).toBe("list");
    expect(parseFeedFilters({ view: "grid" }).view).toBe("grid");
    expect(parseFeedFilters({ view: "inconnu" }).view).toBe("grid");
    expect(parseFeedFilters({ view: ["list", "grid"] }).view).toBe("list");

    expect(parseFeedFilters({ page: "3" }).page).toBe(3);
    for (const page of ["0", "-2", "abc", "1.5"]) {
      expect(parseFeedFilters({ page }).page).toBe(1);
    }
    expect(parseFeedFilters({ page: "9999" }).page).toBe(1000);
    expect(parseFeedFilters({ page: ["2", "5"] }).page).toBe(2);
  });

  it("ne garde mySizes que pour désactiver les tailles du profil", () => {
    expect(parseFeedFilters({ mySizes: "0" }).mySizes).toBe(false);
    expect(parseFeedFilters({ mySizes: ["0", "1"] }).mySizes).toBe(false);
    for (const mySizes of [undefined, "", "1", "false", "00"]) {
      expect(parseFeedFilters({ mySizes }).mySizes).toBeUndefined();
    }

    const off = parseFeedFilters({ mySizes: "0", category: "sneakers" });
    expect(buildFeedHref(off)).toBe("/?category=sneakers&mySizes=0");
    expect(buildFeedHref(off, { category: undefined })).toBe("/?mySizes=0");
    expect(buildFeedHref(off, { mySizes: undefined })).toBe("/?category=sneakers");
    expect(buildFeedHref({}, { mySizes: false })).toBe("/?mySizes=0");
    expect(hasActiveFeedFilters(off)).toBe(true);
    expect(hasActiveFeedFilters(parseFeedFilters({ mySizes: "0" }))).toBe(false);
  });

  it("construit les href avec les valeurs par défaut et les overrides", () => {
    expect(buildFeedHref({})).toBe("/");
    expect(buildFeedHref({}, { view: "list", page: 2 })).toBe("/?view=list&page=2");
    expect(buildFeedHref({ page: 3 }, { view: "list" })).toBe("/?view=list&page=3");
    expect(buildFeedHref({ page: 3 }, { page: 5 })).toBe("/?page=5");
  });

  it("réinitialise la page quand un filtre ou le tri change", () => {
    const filterOverrides = [
      { category: "sneakers" as const },
      { brand: "Kova" },
      { size: "42" },
      { mySizes: false },
      { minPrice: 20 },
      { maxPrice: 80 },
      { q: "runner" },
      { sort: "new" as const },
    ];

    for (const override of filterOverrides) {
      expect(buildFeedHref({ page: 3 }, override)).not.toContain("page=");
    }
  });
});

describe("hasActiveFeedFilters", () => {
  it("ignore le tri, la vue et la page, et détecte les filtres réels", () => {
    expect(hasActiveFeedFilters(parseFeedFilters({}))).toBe(false);
    expect(hasActiveFeedFilters(parseFeedFilters({ sort: "new" }))).toBe(false);
    expect(hasActiveFeedFilters(parseFeedFilters({ view: "list", page: "2" }))).toBe(false);
    for (const params of [
      { category: "sneakers" },
      { brand: "Kova" },
      { size: "42" },
      { minPrice: "10" },
      { maxPrice: "100" },
      { q: "runner" },
    ]) {
      expect(hasActiveFeedFilters(parseFeedFilters(params))).toBe(true);
    }
  });
});

describe("paginateDeals", () => {
  const deals = ["a", "b", "c", "d", "e"];

  it("découpe précisément les pages", () => {
    expect(paginateDeals(deals, 1, 2)).toEqual({
      items: ["a", "b"], currentPage: 1, totalPages: 3, totalCount: 5,
    });
    expect(paginateDeals(deals, 2, 2)).toEqual({
      items: ["c", "d"], currentPage: 2, totalPages: 3, totalCount: 5,
    });
    expect(paginateDeals(deals, 3, 2)).toEqual({
      items: ["e"], currentPage: 3, totalPages: 3, totalCount: 5,
    });
  });

  it("borne la page et gère une liste vide", () => {
    expect(paginateDeals(deals, 99, 2).currentPage).toBe(3);
    expect(paginateDeals(deals, -1, 2).currentPage).toBe(1);
    expect(paginateDeals([], 4)).toEqual({
      items: [], currentPage: 1, totalPages: 1, totalCount: 0,
    });
  });
});

describe("filterFeedDeals", () => {
  it("filtre par recherche insensible aux accents, taille et fourchette de prix", () => {
    const byAccent = filterFeedDeals(
      sampleDeals,
      parseFeedFilters({ q: "graine" })
    );
    expect(byAccent.map((d) => d.id)).toEqual(["tote"]);

    const bySizeAndPrice = filterFeedDeals(
      sampleDeals,
      parseFeedFilters({ size: "42", minPrice: "50", maxPrice: "120" })
    );
    expect(bySizeAndPrice.map((d) => d.id)).toEqual(["runner"]);
  });
});

describe("computeHotScore", () => {
  const nowMs = now.getTime();
  const hoursAgo = (hours: number) => new Date(nowMs - hours * 60 * 60 * 1000);

  it("applique la formule à l'âge 0 et traite une date future comme un âge 0", () => {
    const fresh = computeHotScore(20, now, nowMs);
    expect(fresh).toBeCloseTo(20 / 2 ** 0.35, 10);
    expect(computeHotScore(20, hoursAgo(-5), nowMs)).toBe(fresh);
  });

  it("fait baisser le score d'une offre chaude avec l'âge", () => {
    // 14 h + 2 = 16, et 16^0,35 = 2^1,4
    expect(computeHotScore(20, hoursAgo(14), nowMs)).toBeCloseTo(20 / 2 ** 1.4, 10);
    const scores = [0, 1, 24, 240].map((age) => computeHotScore(20, hoursAgo(age), nowMs));
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(new Set(scores).size).toBe(scores.length);
  });

  it("reste à 0 pour une température nulle, quel que soit l'âge", () => {
    expect(computeHotScore(0, now, nowMs)).toBe(0);
    expect(computeHotScore(0, hoursAgo(48), nowMs)).toBe(0);
  });

  it("garde un score négatif pour une offre froide, qui remonte vers 0 avec l'âge", () => {
    const fresh = computeHotScore(-10, now, nowMs);
    const old = computeHotScore(-10, hoursAgo(48), nowMs);
    expect(fresh).toBeCloseTo(-10 / 2 ** 0.35, 10);
    expect(old).toBeGreaterThan(fresh);
    expect(old).toBeLessThan(0);
  });
});

describe("sortFeedDeals", () => {
  it("garde les deals expirés en dernier quel que soit le tri", () => {
    expect(sortFeedDeals(sampleDeals, "hot", now).map((d) => d.id)).toEqual([
      "runner",
      "tote",
      "expired",
    ]);
    expect(sortFeedDeals(sampleDeals, "new", now).map((d) => d.id)).toEqual([
      "tote",
      "runner",
      "expired",
    ]);
    expect(sortFeedDeals(sampleDeals, "expiring", now).map((d) => d.id)).toEqual([
      "tote",
      "runner",
      "expired",
    ]);
  });
});
