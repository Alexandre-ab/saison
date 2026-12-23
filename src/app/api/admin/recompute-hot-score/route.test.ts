import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getPrisma: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ getPrisma: mocks.getPrisma }));
vi.mock("@/lib/admin-api", () => ({ hasIngestBearer: async () => true, adminGuard: vi.fn() }));

import { computeHotScore } from "@/lib/feed-filters";
import { createTestDb } from "@/lib/test-db";
import { POST } from "./route";

const recompute = () => POST(new Request("https://saison.example", { method: "POST" }));

describe("POST /api/admin/recompute-hot-score", () => {
  let db: ReturnType<typeof createTestDb>;

  beforeAll(async () => {
    db = createTestDb();
    await db.prisma.user.create({ data: { id: "user", name: "Test", email: "test@example.com", passwordHash: "x" } });
  });
  afterAll(() => db?.cleanup());
  beforeEach(() => void mocks.getPrisma.mockResolvedValue(db.prisma));

  // Le moteur SQLite de Prisma n'a pas `pow()` : c'est ce repli qui tourne en développement
  it("recalcule par lots quand `pow()` manque, hors offres non publiées ou à température nulle", async () => {
    const createdAt = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const deal = {
      title: "Offre", brand: "Kova Studio", category: "sneakers", imageUrl: "/deals/test.webp",
      shopUrl: "https://example.com/offre", originalPriceCents: 20000, promoPriceCents: 10000,
      authorId: "user", createdAt,
    };
    await db.prisma.deal.createMany({
      data: [
        ...Array.from({ length: 40 }, (_, i) => ({ ...deal, id: `d${i}`, temperature: i })),
        { ...deal, id: "attente", temperature: 30, status: "pending" },
      ],
    });

    expect(await (await recompute()).json()).toEqual({ updated: 39 });
    const scoreOf = async (id: string) => (await db.prisma.deal.findUniqueOrThrow({ where: { id } })).hotScore;
    expect(await scoreOf("d39")).toBeCloseTo(computeHotScore(39, createdAt), 3);
    expect(await scoreOf("d0")).toBe(0);
    expect(await scoreOf("attente")).toBe(0);
  });

  it("ne lance pas le repli pour une autre erreur", async () => {
    const findMany = vi.fn();
    mocks.getPrisma.mockResolvedValue({
      $executeRaw: vi.fn().mockRejectedValue(new Error("D1 indisponible")),
      deal: { findMany },
    });
    await expect(recompute()).rejects.toThrow("D1 indisponible");
    expect(findMany).not.toHaveBeenCalled();
  });
});
