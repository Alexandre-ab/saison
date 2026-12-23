import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getPrisma: vi.fn(),
  getCloudflareEnv: vi.fn(),
  after: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: mocks.after,
}));
vi.mock("@/lib/auth-helpers", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/prisma", () => ({ getPrisma: mocks.getPrisma }));
vi.mock("@/lib/cloudflare", () => ({ getCloudflareEnv: mocks.getCloudflareEnv }));

import { GET as go } from "@/app/go/[id]/route";
import { MAX_PENDING_DEALS_PER_USER } from "@/lib/moderation";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { createTestDb } from "@/lib/test-db";
import { PATCH as patchStatus } from "./admin/deals/[id]/status/route";
import { PATCH as patchFeed } from "./admin/feeds/[id]/route";
import { POST as forgotPassword } from "./auth/forgot-password/route";
import { POST as resendVerification } from "./auth/resend-verification/route";
import { POST as favorite } from "./deals/[id]/favorite/route";
import { POST as report } from "./deals/[id]/report/route";
import { POST as vote } from "./deals/[id]/vote/route";
import { POST as createDeal } from "./deals/route";

const ADMIN = "admin@example.com";
const EXPIRED_AT = new Date("2026-01-01T00:00:00.000Z");
const context = { params: Promise.resolve({ id: "d1" }) };
const send = (body?: unknown, headers: Record<string, string> = {}, method = "POST") =>
  new Request("https://saison.example/api", { method, headers, body: body === undefined ? null : JSON.stringify(body) });

let db: ReturnType<typeof createTestDb>;
let run = 0;
let userId = "";

/** Membre connecté, avec un identifiant propre à chaque test : les compteurs de limite sont en mémoire. */
const signIn = (user: { email?: string; emailVerifiedAt?: Date | null } = {}) =>
  mocks.getCurrentUser.mockResolvedValue({
    id: userId,
    name: "Camille",
    email: "camille@example.com",
    emailVerifiedAt: new Date(),
    ...user,
  });

const dealData = (id: string, status = "published") => ({
  id,
  title: "Runner",
  brand: "Kova Studio",
  category: "sneakers",
  originalPriceCents: 20000,
  promoPriceCents: 10000,
  shopUrl: `https://shop.example.com/${id}`,
  imageUrl: "/deals/a.jpg",
  authorId: userId,
  status,
});

beforeAll(() => {
  db = createTestDb();
});
afterAll(() => db?.cleanup());

beforeEach(async () => {
  userId = `u${++run}`;
  mocks.getPrisma.mockReset().mockResolvedValue(db.prisma);
  mocks.getCloudflareEnv.mockReset().mockResolvedValue({ ADMIN_EMAILS: ADMIN });
  mocks.after.mockReset();
  await db.prisma.user.deleteMany();
  await db.prisma.user.create({
    data: { id: userId, name: "Camille", email: "camille@example.com", passwordHash: "x" },
  });
  await db.prisma.deal.create({ data: dealData("d1") });
  signIn();
});

describe("e-mail vérifié obligatoire", () => {
  it.each([
    ["voter", vote, { value: 1 }, 200],
    ["signaler", report, { reason: "expired" }, 201],
  ])("pour %s", async (_label, handler, body, okStatus) => {
    signIn({ emailVerifiedAt: null });
    const denied = await handler(send(body), context);
    expect(denied.status).toBe(403);
    expect((await denied.json()).error).toMatch(/^Vérifie ton adresse e-mail depuis ton profil pour /);
    expect((await db.prisma.vote.count()) + (await db.prisma.report.count())).toBe(0);

    signIn();
    expect((await handler(send(body), context)).status).toBe(okStatus);
  });
});

describe("PATCH /api/admin/deals/[id]/status", () => {
  const patch = async (body: unknown) => {
    await db.prisma.deal.update({ where: { id: "d1" }, data: { expiresAt: EXPIRED_AT } });
    expect((await patchStatus(send(body, {}, "PATCH"), context)).status).toBe(200);
    return (await db.prisma.deal.findUniqueOrThrow({ where: { id: "d1" } })).expiresAt;
  };

  it("retire l'expiration uniquement sur demande et à la publication", async () => {
    signIn({ email: ADMIN });
    expect(await patch({ status: "published" })).toEqual(EXPIRED_AT);
    expect(await patch({ status: "rejected", clearExpiration: true })).toEqual(EXPIRED_AT);
    expect(await patch({ status: "published", clearExpiration: true })).toBeNull();
  });

  it("refuse un admin dont l'adresse n'est pas vérifiée", async () => {
    signIn({ email: ADMIN, emailVerifiedAt: null });
    expect((await patchStatus(send({ status: "rejected" }, {}, "PATCH"), context)).status).toBe(403);
  });
});

describe("limites de débit", () => {
  it("/go redirige toujours, mais ne compte plus les clics au-delà de la limite d'un /64", async () => {
    for (let i = 0; i < RATE_LIMITS.RL_WRITE + 3; i++) {
      const res = await go(
        new Request("https://saison.example/go/d1", {
          headers: { "cf-connecting-ip": `2001:db8:1:2::${i.toString(16)}`, "user-agent": "Mozilla/5.0" },
        }),
        context
      );
      expect(res.status).toBe(302);
    }
    expect(await db.prisma.outboundClick.count()).toBe(RATE_LIMITS.RL_WRITE);
  });

  it("favoris : 429 au-delà de la limite", async () => {
    for (let i = 0; i < RATE_LIMITS.RL_WRITE; i++) {
      expect((await favorite(send(), context)).status).toBe(200);
    }
    expect((await favorite(send(), context)).status).toBe(429);
  });
});

describe("POST /api/deals : offres en attente", () => {
  const submit = () => createDeal(new Request("https://saison.example/api/deals", { method: "POST", body: new FormData() }));
  const addDeals = (count: number, status: string) =>
    db.prisma.deal.createMany({ data: Array.from({ length: count }, (_, i) => dealData(`${status}${i}`, status)) });

  it("refuse la sixième offre en attente", async () => {
    await addDeals(MAX_PENDING_DEALS_PER_USER - 1, "pending");
    expect((await submit()).status).toBe(400); // Formulaire vide : la limite n'est pas atteinte
    await db.prisma.deal.create({ data: dealData("derniere", "pending") });
    const res = await submit();
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "Tu as déjà 5 offres en attente de validation." });
  });

  it("ne limite ni un membre de confiance ni un admin", async () => {
    await addDeals(MAX_PENDING_DEALS_PER_USER, "pending");
    signIn({ email: ADMIN });
    expect((await submit()).status).toBe(400);
    signIn();
    await addDeals(2, "published");
    expect((await submit()).status).toBe(400);
  });
});

describe("liens envoyés par e-mail", () => {
  it("renvoi de vérification : 429 pendant 2 minutes", async () => {
    expect((await resendVerification(send())).status).toBe(200);
    const res = await resendVerification(send());
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("120");
    expect(await db.prisma.authToken.count()).toBe(1);
  });

  it("mot de passe oublié : même réponse neutre, un seul jeton", async () => {
    const ask = async () => {
      const res = await forgotPassword(send({ email: "camille@example.com" }));
      await mocks.after.mock.lastCall![0]();
      return { status: res.status, body: await res.json() };
    };
    const first = await ask();
    const { tokenHash } = await db.prisma.authToken.findFirstOrThrow();
    expect(first.status).toBe(200);
    expect(await ask()).toEqual(first);
    expect(await db.prisma.authToken.findMany({ select: { tokenHash: true } })).toEqual([{ tokenHash }]);
  });
});

describe("PATCH /api/admin/feeds/[id]", () => {
  it("n'ouvre pas le corps d'une requête non authentifiée", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const request = send({ active: false }, {}, "PATCH");
    expect((await patchFeed(request, context)).status).toBe(401);
    expect(request.bodyUsed).toBe(false);
  });
});
