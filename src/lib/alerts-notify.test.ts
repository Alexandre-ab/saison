import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ sendAlertDigestEmail: vi.fn() }));
vi.mock("@/lib/email", () => mocks);
vi.stubEnv("AUTH_URL", "https://saison.example");

import { ALERT_COOLDOWN_MS, type AlertDeal } from "./alerts";
import { notifyMatchingAlerts } from "./alerts-notify";
import { createTestDb } from "./test-db";

const NOW = new Date("2026-12-23T10:00:00.000Z");
const later = (ms: number) => new Date(NOW.getTime() + ms);

const DEAL: AlertDeal = {
  id: "deal",
  title: "990v6",
  brand: "New Balance",
  category: "sneakers",
  sizes: '["42"]',
  originalPriceCents: 22000,
  promoPriceCents: 15000,
  lowestPrice30dCents: null,
  expiresAt: null,
  status: "published",
};

describe("notifyMatchingAlerts sur une vraie base SQLite", () => {
  let db: ReturnType<typeof createTestDb>;
  const errorLog = vi.spyOn(console, "error");

  const notify = (now = NOW, deals = [DEAL]) => notifyMatchingAlerts(deals, db.prisma, now);
  const recipients = () => mocks.sendAlertDigestEmail.mock.calls.map(([email]) => email.to).sort();
  const lastSent = async (id: string) =>
    (await db.prisma.alert.findUniqueOrThrow({ where: { id } })).lastNotifiedAt;

  beforeAll(() => {
    db = createTestDb();
  });
  afterAll(() => db.cleanup());

  beforeEach(async () => {
    mocks.sendAlertDigestEmail.mockReset().mockResolvedValue({ ok: true });
    errorLog.mockReset().mockReturnValue(undefined);
    await db.prisma.user.deleteMany();
    await db.prisma.user.createMany({
      data: ["camille", "alex", "nouveau"].map((id) => ({
        id,
        name: id,
        email: `${id}@example.com`,
        passwordHash: "x",
        emailVerifiedAt: id === "nouveau" ? null : NOW,
      })),
    });
    await db.prisma.alert.createMany({
      data: [
        { id: "c1", userId: "camille", brand: "new balance" },
        { id: "c2", userId: "camille", size: "42" },
        { id: "c3", userId: "camille", size: "46" },
        { id: "a1", userId: "alex", category: "sneakers" },
        { id: "n1", userId: "nouveau", category: "sneakers" },
      ],
    });
  });

  it("envoie un seul e-mail par membre vérifié et date les alertes déclenchées", async () => {
    await notify();
    expect(recipients()).toEqual(["alex@example.com", "camille@example.com"]);
    expect(mocks.sendAlertDigestEmail).toHaveBeenCalledWith({
      to: "camille@example.com",
      name: "camille",
      deals: [DEAL],
      baseUrl: "https://saison.example",
    });
    expect(await lastSent("c1")).toEqual(NOW);
    expect(await lastSent("c2")).toEqual(NOW);
    expect(await lastSent("c3")).toBeNull();
  });

  it("attend une heure entre deux envois, même si l'alerte envoyée est en pause", async () => {
    await db.prisma.alert.update({
      where: { id: "c3" },
      data: { active: false, lastNotifiedAt: later(-ALERT_COOLDOWN_MS + 1) },
    });
    await notify();
    expect(recipients()).toEqual(["alex@example.com"]);
    await notify(later(1));
    expect(recipients()).toEqual(["alex@example.com", "camille@example.com"]);
  });

  it("n'envoie qu'un e-mail pour deux publications simultanées", async () => {
    await Promise.all([notify(), notify(NOW, [{ ...DEAL, id: "autre", brand: "Nike" }])]);
    expect(recipients()).toEqual(["alex@example.com", "camille@example.com"]);
  });

  it("ne compte pas un e-mail non parti et poursuit avec les autres membres", async () => {
    const previous = later(-2 * ALERT_COOLDOWN_MS);
    await db.prisma.alert.update({ where: { id: "c1" }, data: { lastNotifiedAt: previous } });
    mocks.sendAlertDigestEmail.mockImplementation(async ({ to }: { to: string }) =>
      to.startsWith("alex") ? { ok: true, skipped: true } : { ok: false, error: "Resend a répondu 429" }
    );
    await notify();
    expect(recipients()).toHaveLength(2);
    expect(await lastSent("c1")).toEqual(previous);
    expect(await lastSent("a1")).toBeNull();
  });

  it("lit toutes les alertes, même au-delà d'un lot", async () => {
    await db.prisma.alert.createMany({
      data: Array.from({ length: 500 }, (_, i) => ({
        id: `b${String(i).padStart(3, "0")}`,
        userId: "alex",
        keywords: "introuvable",
      })),
    });
    await notify();
    expect(recipients()).toEqual(["alex@example.com", "camille@example.com"]);
  });

  it("ne lève jamais d'erreur", async () => {
    mocks.sendAlertDigestEmail.mockRejectedValue(new Error("camille@example.com"));
    await expect(notify()).resolves.toBeUndefined();

    const broken = { alert: { findMany: vi.fn().mockRejectedValue(new Error("D1")) } };
    await expect(notifyMatchingAlerts([DEAL], broken as never, NOW)).resolves.toBeUndefined();
    expect(errorLog).toHaveBeenCalledTimes(3);
    expect(errorLog.mock.calls.flat().join()).not.toContain("camille@");
  });
});
