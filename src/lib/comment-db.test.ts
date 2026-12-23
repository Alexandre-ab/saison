import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createComment, deleteComment, findCommentThreads } from "./comment-db";
import { COMMENTS_PAGE_SIZE, REPLIES_MAX } from "./comment-schemas";
import { createTestDb } from "./test-db";

describe("commentaires et réponses sur une vraie base SQLite", () => {
  let db: ReturnType<typeof createTestDb>;

  beforeAll(async () => {
    db = createTestDb();
    await db.prisma.user.createMany({
      data: ["alice", "bob"].map((id) => ({ id, name: id, email: `${id}@example.com`, passwordHash: "x" })),
    });
    await db.prisma.deal.createMany({
      data: ["deal", "autre"].map((id) => ({
        id,
        title: "Offre",
        brand: "Kova Studio",
        category: "sneakers",
        originalPriceCents: 20000,
        promoPriceCents: 10000,
        shopUrl: "https://example.com/offre",
        imageUrl: "/deals/test.webp",
        temperature: 30,
        authorId: "alice",
      })),
    });
  });
  afterAll(() => db?.cleanup());
  beforeEach(async () => {
    await db.prisma.comment.deleteMany();
    await db.prisma.deal.updateMany({ data: { commentsCount: 0 } });
  });

  async function add(userId: string, body: string, parentId?: string, dealId = "deal") {
    const result = await createComment(db.prisma, { dealId, userId, body, parentId });
    if (!result.ok) throw new Error(result.error);
    return result.comment;
  }

  it("enregistre une réponse avec la réputation de son auteur, sans exposer le score", async () => {
    const parent = await add("bob", "Ça taille grand ?");
    expect(parent).toMatchObject({ parentId: null, replies: [], author: { reputationLevel: 1 } });

    const reply = await add("alice", "Prends une demi-pointure de moins.", parent.id);
    expect(reply.parentId).toBe(parent.id);
    expect(reply.author).toEqual({
      id: "alice",
      name: "alice",
      reputationLevel: 2,
      reputationLabel: "Éclaireur",
    });
  });

  it("refuse une réponse à une réponse (un seul niveau)", async () => {
    const parent = await add("bob", "Question");
    const reply = await add("alice", "Réponse", parent.id);

    expect(
      await createComment(db.prisma, { dealId: "deal", userId: "bob", body: "Encore", parentId: reply.id })
    ).toEqual({
      ok: false,
      status: 400,
      error: "Tu ne peux répondre qu'à un commentaire principal.",
    });
    expect(await db.prisma.comment.count()).toBe(2);
  });

  it("refuse un parent inconnu ou rattaché à une autre offre", async () => {
    const elsewhere = await add("bob", "Ailleurs", undefined, "autre");
    for (const parentId of ["inconnu", elsewhere.id]) {
      expect(
        await createComment(db.prisma, { dealId: "deal", userId: "bob", body: "Réponse", parentId })
      ).toMatchObject({ ok: false, status: 404 });
    }
    expect(await db.prisma.comment.count()).toBe(1);
  });

  const commentsCount = async (id = "deal") =>
    (await db.prisma.deal.findUniqueOrThrow({ where: { id } })).commentsCount;

  it("supprimer un commentaire principal supprime ses réponses et corrige le compteur de l'offre", async () => {
    const parent = await add("bob", "Question");
    await add("alice", "Réponse 1", parent.id);
    await add("bob", "Réponse 2", parent.id);
    await add("bob", "Autre question");
    await add("bob", "Ailleurs", undefined, "autre");
    expect(await commentsCount()).toBe(4);

    expect(await deleteComment(db.prisma, { commentId: parent.id, userId: "bob" })).toBe("deleted");
    expect((await db.prisma.comment.findMany({ where: { dealId: "deal" } })).map((row) => row.body)).toEqual([
      "Autre question",
    ]);
    expect(await commentsCount()).toBe(1);
    expect(await commentsCount("autre")).toBe(1);
  });

  it("ne compte pas une réponse refusée et ne supprime pas le commentaire d'un autre membre", async () => {
    const parent = await add("bob", "Question");
    await createComment(db.prisma, { dealId: "deal", userId: "alice", body: "Réponse", parentId: "inconnu" });
    expect(await deleteComment(db.prisma, { commentId: parent.id, userId: "alice" })).toBe("forbidden");
    expect(await deleteComment(db.prisma, { commentId: "inconnu", userId: "bob" })).toBe("not_found");
    expect(await db.prisma.comment.count()).toBe(1);
    expect(await commentsCount()).toBe(1);
  });

  it("pagine les commentaires principaux seulement, réponses dans l'ordre d'écriture", async () => {
    const total = COMMENTS_PAGE_SIZE + 1;
    await db.prisma.comment.createMany({
      data: Array.from({ length: total }, (_, i) => ({
        id: `c${i}`,
        body: `Commentaire ${i}`,
        dealId: "deal",
        userId: "bob",
        createdAt: new Date(2026, 0, 1, 0, i),
      })),
    });
    // Plus récentes que tous les commentaires, sur deux fils différents : le plafond vaut pour chaque fil
    await db.prisma.comment.createMany({
      data: ["c50", "c49"].flatMap((parentId) =>
        Array.from({ length: REPLIES_MAX + 1 }, (_, i) => ({
          body: `${parentId} réponse ${i}`,
          dealId: "deal",
          userId: "alice",
          parentId,
          createdAt: new Date(2026, 1, 1, 0, i),
        }))
      ),
    });

    const first = await findCommentThreads(db.prisma, "deal");
    expect(first.threads).toHaveLength(COMMENTS_PAGE_SIZE);
    expect(first.nextCursor).toBe("c1");
    expect(new Set(first.authorIds)).toEqual(new Set(["alice", "bob"]));
    for (const thread of first.threads.slice(0, 2)) {
      expect(thread.replies.map((reply) => reply.body)).toEqual(
        Array.from({ length: REPLIES_MAX }, (_, i) => `${thread.id} réponse ${i}`)
      );
    }

    const second = await findCommentThreads(db.prisma, "deal", first.nextCursor!);
    expect(second.threads.map((thread) => thread.id)).toEqual(["c0"]);
    expect(second.nextCursor).toBeNull();
  });
});
