import { beforeEach, expect, it, vi } from "vitest";

const comment = vi.hoisted(() => ({ deleteMany: vi.fn(), findUnique: vi.fn() }));
vi.mock("@/lib/auth-helpers", () => ({ getCurrentUser: async () => ({ id: "user" }) }));
vi.mock("@/lib/prisma", () => ({ getPrisma: async () => ({ comment }) }));

import { DELETE } from "./route";

const remove = () =>
  DELETE(new Request("https://saison.example"), { params: Promise.resolve({ commentId: "c1" }) });

beforeEach(() => {
  comment.deleteMany.mockReset();
  comment.findUnique.mockReset();
});

// D1 additionne les réponses supprimées en cascade, contrairement à SQLite
it.each([1, 4])("confirme la suppression quand la base compte %i ligne(s)", async (count) => {
  comment.deleteMany.mockResolvedValue({ count });
  expect((await remove()).status).toBe(200);
  expect(comment.deleteMany).toHaveBeenCalledWith({ where: { id: "c1", userId: "user" } });
});

it("distingue le commentaire d'un autre membre d'un commentaire inconnu", async () => {
  comment.deleteMany.mockResolvedValue({ count: 0 });
  comment.findUnique.mockResolvedValueOnce({ id: "c1" }).mockResolvedValueOnce(null);
  expect((await remove()).status).toBe(403);
  expect((await remove()).status).toBe(404);
});
