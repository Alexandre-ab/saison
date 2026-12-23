import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sendNewsletterConfirmEmail: vi.fn(),
  sendNewsletterDailyEmail: vi.fn(),
}));
vi.mock("@/lib/email", () => mocks);

import { generateRawAuthToken, hashAuthToken } from "./auth-tokens";
import {
  confirmSubscription,
  createPendingSubscription,
  NEWSLETTER_BATCH_SIZE,
  NEWSLETTER_CONFIRM_TTL_MS,
  NEWSLETTER_MIN_INTERVAL_MS,
  newsletterSubscribeSchema,
  newsletterTokenSchema,
  newsletterUnsubscribeSchema,
  requestSubscription,
  sendDailyNewsletter,
  signUnsubscribeToken,
  unsubscribe,
  verifyUnsubscribeToken,
} from "./newsletter";
import { createTestDb } from "./test-db";

const SECRET = "secret-de-test";
const BASE_URL = "https://saison.example";
const EMAIL = "camille@example.com";
const NOW = new Date("2026-12-23T07:00:00.000Z");
const later = (ms: number) => new Date(NOW.getTime() + ms);

describe("schémas", () => {
  it("valide l'inscription et les deux formes de jeton", () => {
    expect(newsletterSubscribeSchema.parse({ email: " Camille@Example.com " }).email).toBe(EMAIL);
    expect(newsletterSubscribeSchema.safeParse({ email: "camille" }).success).toBe(false);

    const confirmToken = generateRawAuthToken();
    const unsubscribeToken = signUnsubscribeToken("abonne-1", SECRET);
    expect(newsletterTokenSchema.safeParse({ token: confirmToken }).success).toBe(true);
    expect(newsletterTokenSchema.safeParse({ token: unsubscribeToken }).success).toBe(false);
    expect(newsletterUnsubscribeSchema.safeParse({ token: unsubscribeToken }).success).toBe(true);
    expect(newsletterUnsubscribeSchema.safeParse({ token: confirmToken }).success).toBe(false);
    expect(newsletterUnsubscribeSchema.safeParse(null).error?.issues[0]?.message).toBe("Requête invalide.");
  });
});

describe("jeton de désinscription", () => {
  const token = signUnsubscribeToken("abonne-1", SECRET);

  it("retrouve l'abonné, de façon stable d'un e-mail à l'autre", () => {
    expect(signUnsubscribeToken("abonne-1", SECRET)).toBe(token);
    expect(verifyUnsubscribeToken(token, SECRET)).toBe("abonne-1");
  });

  it("refuse un autre abonné, un autre secret ou un jeton modifié", () => {
    const signature = token.split(":")[2]!;
    expect(verifyUnsubscribeToken(token, "autre-secret")).toBeNull();
    for (const forged of [
      `unsub:abonne-2:${signature}`,
      `unsub:abonne-1:${"A".repeat(43)}`,
      `${token}x`,
      `${token}\n`,
      `unsub:abonne-1:`,
      signature,
      "",
    ]) {
      expect(verifyUnsubscribeToken(forged, SECRET)).toBeNull();
    }
  });
});

describe("newsletter sur une vraie base SQLite", () => {
  let db: ReturnType<typeof createTestDb>;
  const errorLog = vi.spyOn(console, "error");

  const subscribe = (now = NOW) => createPendingSubscription(db.prisma, EMAIL, SECRET, now);
  const read = (email = EMAIL) => db.prisma.newsletterSubscriber.findUniqueOrThrow({ where: { email } });
  const send = (now = NOW) => sendDailyNewsletter(db.prisma, BASE_URL, SECRET, now);
  const recipients = () => mocks.sendNewsletterDailyEmail.mock.calls.map(([email]) => email.to).sort();

  beforeAll(async () => {
    db = createTestDb();
    await db.prisma.user.create({
      data: { id: "user", name: "Test", email: "test@example.com", passwordHash: "x" },
    });
  });
  afterAll(() => db?.cleanup());

  beforeEach(async () => {
    mocks.sendNewsletterConfirmEmail.mockReset().mockResolvedValue({ ok: true });
    mocks.sendNewsletterDailyEmail.mockReset().mockResolvedValue({ ok: true });
    errorLog.mockReset().mockReturnValue(undefined);
    await db.prisma.newsletterSubscriber.deleteMany();
  });

  describe("inscription", () => {
    it("n'enregistre que des empreintes et envoie le lien de confirmation", async () => {
      await requestSubscription(db.prisma, EMAIL, BASE_URL, SECRET);
      const [{ to, confirmUrl }] = mocks.sendNewsletterConfirmEmail.mock.calls[0]!;
      const token = new URL(confirmUrl).searchParams.get("token")!;
      expect(to).toBe(EMAIL);
      expect(confirmUrl.startsWith(`${BASE_URL}/newsletter/confirm?token=`)).toBe(true);

      const row = await read();
      expect(row).toMatchObject({
        status: "pending",
        confirmTokenHash: hashAuthToken(token),
        unsubscribeTokenHash: hashAuthToken(signUnsubscribeToken(row.id, SECRET)),
        confirmedAt: null,
      });
      expect(JSON.stringify(row)).not.toContain(token);
    });

    it("confirme une seule fois, avant 24 h", async () => {
      const token = (await subscribe())!;
      expect(await confirmSubscription(db.prisma, token, later(NEWSLETTER_CONFIRM_TTL_MS))).toBe(false);
      expect(await confirmSubscription(db.prisma, generateRawAuthToken(), NOW)).toBe(false);

      const results = await Promise.all([1, 2, 3].map(() => confirmSubscription(db.prisma, token, later(1))));
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await read()).toMatchObject({
        status: "confirmed",
        confirmedAt: later(1),
        confirmTokenHash: null,
        confirmExpiresAt: null,
      });
    });

    it("remplace le lien précédent tant que l'adresse n'est pas confirmée", async () => {
      const first = (await subscribe())!;
      const second = (await subscribe())!;
      expect(await confirmSubscription(db.prisma, first, NOW)).toBe(false);
      expect(await confirmSubscription(db.prisma, second, NOW)).toBe(true);
    });

    it("ne touche pas à une adresse déjà confirmée", async () => {
      await confirmSubscription(db.prisma, (await subscribe())!, NOW);
      const before = await read();
      await requestSubscription(db.prisma, EMAIL, BASE_URL, SECRET);
      expect(await read()).toEqual(before);
      expect(mocks.sendNewsletterConfirmEmail).not.toHaveBeenCalled();
    });

    it("désinscrit, annule le lien en attente et permet de revenir avec une nouvelle confirmation", async () => {
      const token = (await subscribe())!;
      const { id } = await read();
      await unsubscribe(db.prisma, id);
      expect(await confirmSubscription(db.prisma, token, NOW)).toBe(false);
      expect((await read()).status).toBe("unsubscribed");

      const again = (await subscribe())!;
      expect((await read()).status).toBe("pending");
      expect(await confirmSubscription(db.prisma, again, NOW)).toBe(true);
      await expect(unsubscribe(db.prisma, "inconnu")).resolves.toBeUndefined();
    });
  });

  describe("envoi quotidien", () => {
    const addSubscriber = (id: string, data: { status?: string; lastSentAt?: Date } = {}) =>
      db.prisma.newsletterSubscriber.create({
        data: { id, email: `${id}@example.com`, status: "confirmed", unsubscribeTokenHash: id, ...data },
      });

    beforeEach(async () => {
      await db.prisma.deal.deleteMany();
      const deal = {
        title: "Offre",
        brand: "Kova Studio",
        category: "sneakers",
        originalPriceCents: 20000,
        promoPriceCents: 10000,
        shopUrl: "https://example.com/offre",
        imageUrl: "/deals/test.webp",
        authorId: "user",
      };
      await db.prisma.deal.createMany({
        data: [
          ...Array.from({ length: 12 }, (_, i) => ({ ...deal, id: `d${i}`, hotScore: i })),
          { ...deal, id: "expiree", hotScore: 99, expiresAt: later(-1) },
          { ...deal, id: "attente", hotScore: 99, status: "pending" },
        ],
      });
    });

    it("envoie les 10 meilleures offres actives aux seuls abonnés confirmés et éligibles", async () => {
      await addSubscriber("nouveau");
      await addSubscriber("hier", { lastSentAt: later(-NEWSLETTER_MIN_INTERVAL_MS - 1) });
      await addSubscriber("servi", { lastSentAt: later(-NEWSLETTER_MIN_INTERVAL_MS) });
      await addSubscriber("attente", { status: "pending" });
      await addSubscriber("parti", { status: "unsubscribed" });

      expect(await send()).toEqual({ dealsCount: 10, sent: 2, skipped: 1, failed: 0, remaining: 0 });
      expect(recipients()).toEqual(["hier@example.com", "nouveau@example.com"]);
      expect((await read("nouveau@example.com")).lastSentAt).toEqual(NOW);

      const { deals, unsubscribeUrl } = mocks.sendNewsletterDailyEmail.mock.calls.find(
        ([email]) => email.to === "nouveau@example.com"
      )![0];
      expect(deals.map(({ id }: { id: string }) => id)).toEqual(
        Array.from({ length: 10 }, (_, i) => `d${11 - i}`)
      );
      const url = new URL(unsubscribeUrl);
      expect(url.pathname).toBe("/newsletter/unsubscribe");
      expect(verifyUnsubscribeToken(url.searchParams.get("token")!, SECRET)).toBe("nouveau");
    });

    it("n'écrit qu'une fois à chacun lors de deux appels simultanés", async () => {
      await addSubscriber("a");
      await addSubscriber("b");
      const reports = await Promise.all([send(), send()]);
      expect(recipients()).toEqual(["a@example.com", "b@example.com"]);
      expect(reports[0].sent + reports[1].sent).toBe(2);
    });

    it("annule la réservation si rien n'est parti", async () => {
      const previous = later(-2 * NEWSLETTER_MIN_INTERVAL_MS);
      await addSubscriber("echec", { lastSentAt: previous });
      await addSubscriber("sans-cle");
      await addSubscriber("erreur");
      mocks.sendNewsletterDailyEmail.mockImplementation(async ({ to }: { to: string }) => {
        if (to.startsWith("echec")) return { ok: false, error: "Resend a répondu 429" };
        return { ok: true, ...(to.startsWith("sans-cle") ? { skipped: true } : {}) };
      });
      expect(await send()).toEqual({ dealsCount: 10, sent: 1, skipped: 1, failed: 1, remaining: 2 });
      expect((await read("echec@example.com")).lastSentAt).toEqual(previous);
      expect((await read("sans-cle@example.com")).lastSentAt).toBeNull();
    });

    it("sert tout le monde en plusieurs lots, sans rester bloqué sur des adresses en échec", async () => {
      const row = (id: string, updatedAt: Date) => ({
        id,
        email: `${id}@example.com`,
        status: "confirmed",
        unsubscribeTokenHash: id,
        updatedAt,
      });
      await db.prisma.newsletterSubscriber.createMany({
        data: [
          ...Array.from({ length: NEWSLETTER_BATCH_SIZE - 1 }, (_, i) => row(`echec-${i}`, new Date(0))),
          ...Array.from({ length: 5 }, (_, i) => row(`ok-${i}`, new Date(1000 + i))),
        ],
      });
      mocks.sendNewsletterDailyEmail.mockImplementation(async ({ to }: { to: string }) =>
        to.startsWith("echec") ? { ok: false, error: "Resend a répondu 422" } : { ok: true }
      );
      const failing = NEWSLETTER_BATCH_SIZE - 1;
      expect(await send()).toMatchObject({ sent: 1, failed: failing, remaining: failing + 4 });
      expect(await send()).toMatchObject({ sent: 4, remaining: failing });
    });

    it("signale les abonnés restants même quand tout un lot échoue", async () => {
      await db.prisma.newsletterSubscriber.createMany({
        data: Array.from({ length: NEWSLETTER_BATCH_SIZE + 3 }, (_, i) => ({
          email: `${i}@example.com`,
          status: "confirmed",
          unsubscribeTokenHash: `${i}`,
          updatedAt: new Date(i),
        })),
      });
      mocks.sendNewsletterDailyEmail.mockResolvedValue({ ok: false, error: "Resend a répondu 500" });
      expect(await send()).toMatchObject({
        sent: 0,
        failed: NEWSLETTER_BATCH_SIZE,
        remaining: NEWSLETTER_BATCH_SIZE + 3,
      });

      mocks.sendNewsletterDailyEmail.mockResolvedValue({ ok: true });
      expect(await send()).toMatchObject({ sent: NEWSLETTER_BATCH_SIZE, remaining: 3 });
      expect(await send()).toMatchObject({ sent: 3, remaining: 0 });
    });

    it("n'envoie rien sans offre active", async () => {
      await addSubscriber("a");
      await db.prisma.deal.deleteMany();
      expect(await send()).toEqual({ dealsCount: 0, sent: 0, skipped: 0, failed: 0, remaining: 0 });
      expect((await read("a@example.com")).lastSentAt).toBeNull();
    });
  });
});
