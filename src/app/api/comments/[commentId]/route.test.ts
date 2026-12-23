import { beforeEach, expect, it, vi } from "vitest";

const prisma = vi.hoisted(() => ({
  comment: { deleteMany: vi.fn(), findUnique: vi.fn() },
  $executeRaw: vi.fn(),
  $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
}));
vi.mock("@/lib/auth-helpers", () => ({ getCurrentUser: async () => ({ id: "user" }) }));
vi.mock("@/lib/prisma", () => ({ getPrisma: async () => prisma }));

import { DELETE } from "./route";

const remove = () =>
  DELETE(new Request("https://saison.example"), { params: Promise.resolve({ commentId: "c1" }) });

beforeEach(() => {
  prisma.comment.deleteMany.mockReset();
  prisma.comment.findUnique.mockReset().mockResolvedValue({ userId: "user", dealId: "deal" });
  prisma.$executeRaw.mockReset().mockResolvedValue(1);
});

// D1 additionne les réponses supprimées en cascade, contrairement à SQLite
it.each([1, 4])("confirme la suppression quand la base compte %i ligne(s)", async (count) => {
  prisma.comment.deleteMany.mockResolvedValue({ count });
  expect((await remove()).status).toBe(200);
  expect(prisma.comment.deleteMany).toHaveBeenCalledWith({ where: { id: "c1", userId: "user" } });
  expect(prisma.$executeRaw).toHaveBeenCalledOnce();
});

it("distingue le commentaire d'un autre membre d'un commentaire inconnu", async () => {
  prisma.comment.findUnique.mockResolvedValueOnce({ userId: "autre", dealId: "deal" }).mockResolvedValueOnce(null);
  expect((await remove()).status).toBe(403);
  expect((await remove()).status).toBe(404);
  expect(prisma.comment.deleteMany).not.toHaveBeenCalled();
});

it("répond 404 si le commentaire vient d'être supprimé par une autre requête", async () => {
  prisma.comment.deleteMany.mockResolvedValue({ count: 0 });
  expect((await remove()).status).toBe(404);
});
