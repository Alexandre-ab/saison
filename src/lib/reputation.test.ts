import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getReputation, getUsersReputationMap } from "./reputation";
import { createTestDb } from "./test-db";

describe("getReputation", () => {
  it.each([
    [-40, 1, "Membre", "neutral"],
    [0, 1, "Membre", "neutral"],
    [24, 1, "Membre", "neutral"],
    [25, 2, "Éclaireur", "warm"],
    [99, 2, "Éclaireur", "warm"],
    [100, 3, "Curateur", "hot"],
    [5000, 3, "Curateur", "hot"],
  ] as const)("score %i → niveau %i (%s)", (score, level, label, tone) => {
    expect(getReputation(score)).toEqual({ level, label, tone });
  });
});

describe("getUsersReputationMap sur une vraie base SQLite", () => {
  let db: ReturnType<typeof createTestDb>;

  beforeAll(async () => {
    db = createTestDb();
    const users = ["membre", "eclaireur", "curateur", "attente"];
    await db.prisma.user.createMany({
      data: users.map((id) => ({ id, name: id, email: `${id}@example.com`, passwordHash: "x" })),
    });
    const deal = (authorId: string, temperature: number, status = "published") => ({
      title: "Offre",
      brand: "Kova Studio",
      category: "sneakers",
      originalPriceCents: 20000,
      promoPriceCents: 10000,
      shopUrl: "https://example.com/offre",
      imageUrl: "/deals/test.webp",
      authorId,
      temperature,
      status,
    });
    await db.prisma.deal.createMany({
      data: [
        deal("eclaireur", 40),
        deal("eclaireur", -15),
        deal("curateur", 60),
        deal("curateur", 40),
        // Ni en attente, ni rejetée : seules les offres publiées comptent
        deal("attente", 500, "pending"),
        deal("attente", 500, "rejected"),
        deal("attente", 24),
      ],
    });
  });
  afterAll(() => db?.cleanup());

  it("additionne les offres publiées de tous les membres en une seule requête", async () => {
    const groupBy = vi.spyOn(db.prisma.deal, "groupBy");
    const map = await getUsersReputationMap(db.prisma, [
      "membre",
      "eclaireur",
      "curateur",
      "attente",
      "curateur",
    ]);

    expect(Object.fromEntries([...map].map(([id, { level }]) => [id, level]))).toEqual({
      membre: 1,
      eclaireur: 2,
      curateur: 3,
      attente: 1,
    });
    expect(groupBy).toHaveBeenCalledTimes(1);
    groupBy.mockRestore();
  });

  it("ne lit rien sans membre et découpe au-delà de la limite de paramètres de D1", async () => {
    const groupBy = vi.spyOn(db.prisma.deal, "groupBy");
    expect((await getUsersReputationMap(db.prisma, [])).size).toBe(0);
    expect(groupBy).not.toHaveBeenCalled();

    const ids = [...Array.from({ length: 95 }, (_, i) => `inconnu-${i}`), "curateur"];
    const map = await getUsersReputationMap(db.prisma, ids);
    expect(map.size).toBe(96);
    expect(map.get("curateur")?.level).toBe(3);
    expect(groupBy).toHaveBeenCalledTimes(2);
    groupBy.mockRestore();
  });
});
