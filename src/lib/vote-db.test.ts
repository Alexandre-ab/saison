import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { computeHotScore } from "./feed-filters";
import { createTestDb } from "./test-db";
import { applyVote } from "./vote-db";
import type { VoteValue } from "./vote-schemas";

const START_TEMPERATURE = 5;

describe("applyVote sur une vraie base SQLite", () => {
  let db: ReturnType<typeof createTestDb>;

  beforeAll(async () => {
    db = createTestDb();
    await db.prisma.user.create({
      data: { id: "user", name: "Test", email: "test@example.com", passwordHash: "x" },
    });
  });
  afterAll(() => db?.cleanup());

  beforeEach(async () => {
    await db.prisma.deal.deleteMany();
    await db.prisma.deal.create({
      data: {
        id: "deal",
        title: "Offre",
        brand: "Kova Studio",
        category: "sneakers",
        originalPriceCents: 20000,
        promoPriceCents: 10000,
        shopUrl: "https://example.com/offre",
        imageUrl: "/deals/test.webp",
        temperature: START_TEMPERATURE,
        hotScore: START_TEMPERATURE,
        authorId: "user",
      },
    });
  });

  const readDeal = () => db.prisma.deal.findUniqueOrThrow({ where: { id: "deal" } });
  const readVote = () =>
    db.prisma.vote.findUnique({ where: { userId_dealId: { userId: "user", dealId: "deal" } } });
  const createVote = (value: VoteValue) =>
    db.prisma.vote.create({ data: { id: "vote", value, userId: "user", dealId: "deal" } });

  async function vote(clicked: VoteValue, existing: { id: string; value: number } | null) {
    return applyVote(db.prisma, { deal: await readDeal(), userId: "user", existing, clicked });
  }

  it("crée, inverse puis supprime le vote en suivant la température et le score", async () => {
    expect(await vote(1, null)).toEqual({ temperature: 6, userVote: 1, delta: 1 });
    expect(await vote(-1, await readVote())).toEqual({ temperature: 4, userVote: -1, delta: -2 });
    expect((await readVote())?.value).toBe(-1);
    expect(await vote(-1, await readVote())).toEqual({ temperature: 5, userVote: null, delta: 1 });
    expect(await readVote()).toBeNull();

    const deal = await readDeal();
    expect(deal.hotScore).toBeCloseTo(computeHotScore(5, deal.createdAt), 3);
  });

  // Vote lu par la requête, puis modifié ou supprimé par une autre avant l'écriture
  it.each([
    { action: "suppression", clicked: 1, conflict: "modifié" },
    { action: "suppression", clicked: 1, conflict: "supprimé" },
    { action: "modification", clicked: -1, conflict: "modifié" },
    { action: "modification", clicked: -1, conflict: "supprimé" },
  ] as const)("$action d'un vote déjà $conflict : P2025, offre intacte", async ({ clicked, conflict }) => {
    const stale = await createVote(1);
    if (conflict === "modifié") await db.prisma.vote.update({ where: { id: "vote" }, data: { value: -1 } });
    else await db.prisma.vote.delete({ where: { id: "vote" } });
    const before = { deal: await readDeal(), vote: await readVote() };

    await expect(vote(clicked, stale)).rejects.toMatchObject({ code: "P2025" });
    expect({ deal: await readDeal(), vote: await readVote() }).toEqual(before);
  });

  it("création en double : P2002, offre intacte", async () => {
    await createVote(1);
    const before = await readDeal();
    await expect(vote(1, null)).rejects.toMatchObject({ code: "P2002" });
    expect(await readDeal()).toEqual(before);
  });

  it("n'applique qu'une seule de plusieurs suppressions simultanées", async () => {
    const existing = await createVote(1);
    const results = await Promise.allSettled([vote(1, existing), vote(1, existing), vote(1, existing)]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect((await readDeal()).temperature).toBe(START_TEMPERATURE - 1);
  });

  it("SQLite annule aussi une température déjà écrite dans la transaction", async () => {
    await createVote(1);
    await expect(
      db.prisma.$transaction([
        db.prisma.deal.update({ where: { id: "deal" }, data: { temperature: { increment: -1 } } }),
        db.prisma.vote.delete({ where: { id: "vote", value: -1 } }),
      ])
    ).rejects.toMatchObject({ code: "P2025" });
    expect((await readDeal()).temperature).toBe(START_TEMPERATURE);
  });
});
