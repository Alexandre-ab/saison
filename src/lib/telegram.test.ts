import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCloudflareEnv: vi.fn() }));
vi.mock("@/lib/cloudflare", () => mocks);

import {
  formatTelegramDealMessage,
  maybePostDealToTelegram,
  parseTelegramThreshold,
  sendTelegramMessage,
  type TelegramDeal,
} from "./telegram";
import { createTestDb } from "./test-db";

const BASE_URL = "https://saison.example";
const ENV = { TELEGRAM_BOT_TOKEN: "123:secret", TELEGRAM_CHAT_ID: "@saison", AUTH_URL: BASE_URL };
const DEAL: TelegramDeal = {
  id: "deal",
  title: "990v6 <gris>",
  brand: "New Balance & Co",
  sizes: '["41","42"]',
  originalPriceCents: 20000,
  promoPriceCents: 12000,
  lowestPrice30dCents: 15000,
  promoCode: "SAISON<20>",
};

const fetchMock = vi.fn();
const errorLog = vi.spyOn(console, "error");

beforeEach(() => {
  mocks.getCloudflareEnv.mockReset().mockResolvedValue(ENV);
  fetchMock.mockReset().mockImplementation(async () => Response.json({ ok: true }));
  errorLog.mockReset().mockReturnValue(undefined);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
  vi.stubEnv("TELEGRAM_CHAT_ID", "");
  vi.stubEnv("TELEGRAM_TEMP_THRESHOLD", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("parseTelegramThreshold", () => {
  it.each([
    ["1", 1],
    [" 40 ", 40],
    ["1000", 1000],
    ["0", 25],
    ["1001", 25],
    ["-5", 25],
    ["12.5", 25],
    ["1e2", 25],
    ["abc", 25],
    ["", 25],
    [null, 25],
    [undefined, 25],
  ])("%s → %i", (raw, expected) => {
    expect(parseTelegramThreshold(raw)).toBe(expected);
  });
});

describe("formatTelegramDealMessage", () => {
  it("présente l'offre, échappe le HTML et place la fiche en premier lien", () => {
    const text = formatTelegramDealMessage(DEAL, BASE_URL);
    expect(text).toContain("<b>New Balance &amp; Co</b>\n990v6 &lt;gris&gt;");
    expect(text).toMatch(/<b>120\s€<\/b> \(−20 %\)/);
    expect(text).toMatch(/Prix le plus bas sur 30 jours : <s>150\s€<\/s>/);
    expect(text).toContain("Tailles : 41, 42");
    expect(text).toContain("Code promo : <code>SAISON&lt;20&gt;</code>");
    expect(text.match(/href="[^"]+"/g)).toEqual([
      `href="${BASE_URL}/deals/deal"`,
      `href="${BASE_URL}/go/deal?src=social"`,
    ]);
  });

  it("omet les lignes vides et n'affiche jamais la température", () => {
    const bare = { ...DEAL, sizes: "[]", promoCode: null, lowestPrice30dCents: 12000, temperature: 777 };
    const text = formatTelegramDealMessage(bare, BASE_URL);
    expect(text).not.toMatch(/Tailles|Code promo|<s>|%|777|°|température/i);
  });
});

describe("sendTelegramMessage", () => {
  const send = () => sendTelegramMessage({ botToken: "123:secret", chatId: "@saison", text: "Salut" });

  it("appelle l'API Bot avec un délai maximal de 8 s", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    expect(await send()).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.telegram.org/bot123:secret/sendMessage");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ chat_id: "@saison", text: "Salut", parse_mode: "HTML" });
    expect(timeout).toHaveBeenCalledWith(8000);
  });

  it("renvoie une erreur sans lever ni citer le jeton", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ok: false }, { status: 403 }));
    expect(await send()).toEqual({ ok: false, error: "Telegram a répondu 403" });
    fetchMock.mockRejectedValueOnce(new TypeError("https://api.telegram.org/bot123:secret"));
    expect(await send()).toEqual({ ok: false, error: "Telegram injoignable (TypeError)" });
  });
});

describe("maybePostDealToTelegram sur une vraie base SQLite", () => {
  let db: ReturnType<typeof createTestDb>;
  const post = () => maybePostDealToTelegram("deal", db.prisma);
  const postedAt = async () =>
    (await db.prisma.deal.findUniqueOrThrow({ where: { id: "deal" } })).telegramPostedAt;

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
        ...DEAL,
        category: "sneakers",
        shopUrl: "https://example.com/offre",
        imageUrl: "/deals/test.webp",
        temperature: 25,
        authorId: "user",
      },
    });
  });

  it("publie une seule fois, même avec des votes simultanés", async () => {
    await Promise.all([post(), post(), post()]);
    await post();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).text).toContain(`${BASE_URL}/deals/deal`);
    expect(await postedAt()).toBeInstanceOf(Date);
  });

  it.each([
    ["température insuffisante", { temperature: 24 }],
    ["offre en attente", { status: "pending" }],
    ["offre expirée", { expiresAt: new Date(Date.now() - 1000) }],
  ])("ne publie pas : %s", async (_label, data) => {
    await db.prisma.deal.update({ where: { id: "deal" }, data });
    await post();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await postedAt()).toBeNull();
  });

  it("applique le seuil configuré", async () => {
    mocks.getCloudflareEnv.mockResolvedValue({ ...ENV, TELEGRAM_TEMP_THRESHOLD: "26" });
    await post();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"])("sans effet si %s est absent", async (key) => {
    mocks.getCloudflareEnv.mockResolvedValue({ ...ENV, [key]: undefined });
    await post();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await postedAt()).toBeNull();
  });

  it("annule la réservation si l'envoi échoue, puis réessaie", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ok: false }, { status: 500 }));
    await post();
    expect(await postedAt()).toBeNull();
    expect(errorLog.mock.calls.flat().join()).not.toContain("secret");

    await post();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await postedAt()).toBeInstanceOf(Date);
  });

  it("ne lève jamais d'erreur", async () => {
    const broken = { deal: { updateMany: vi.fn().mockRejectedValue(new Error("D1")) } };
    await expect(maybePostDealToTelegram("deal", broken as never)).resolves.toBeUndefined();
  });
});
