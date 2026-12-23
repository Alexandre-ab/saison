import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCloudflareEnv: vi.fn() }));
vi.mock("@/lib/cloudflare", () => ({ getCloudflareEnv: mocks.getCloudflareEnv }));

import {
  sendAlertDigestEmail,
  sendNewsletterConfirmEmail,
  sendNewsletterDailyEmail,
  sendPasswordResetEmail,
  sendTransactionalEmail,
  sendVerificationEmail,
} from "./email";

const fetchMock = vi.fn();
const errorLog = vi.spyOn(console, "error");
const infoLog = vi.spyOn(console, "info");

const EMAIL = { to: "camille@example.com", subject: "Objet", html: "<p>Bonjour</p>", text: "Bonjour" };

beforeEach(() => {
  mocks.getCloudflareEnv.mockReset().mockResolvedValue({ RESEND_API_KEY: "re_cf" });
  fetchMock.mockReset().mockImplementation(async () => Response.json({ id: "1" }));
  errorLog.mockReset().mockReturnValue(undefined);
  infoLog.mockReset().mockReturnValue(undefined);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("EMAIL_FROM", "");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const sentBody = () => JSON.parse(fetchMock.mock.calls[0]![1].body);

describe("sendTransactionalEmail", () => {
  it("n'envoie rien sans clé, avec un log en développement seulement", async () => {
    mocks.getCloudflareEnv.mockResolvedValue(null);
    expect(await sendTransactionalEmail(EMAIL)).toEqual({ ok: true, skipped: true });
    expect(infoLog).not.toHaveBeenCalled();

    vi.stubEnv("NODE_ENV", "development");
    expect(await sendTransactionalEmail(EMAIL)).toEqual({ ok: true, skipped: true });
    expect(infoLog.mock.calls).toEqual([["[email] skipped"]]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("appelle l'API Resend avec la clé, l'expéditeur par défaut et un délai maximal", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    expect(await sendTransactionalEmail(EMAIL)).toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer re_cf",
      "Content-Type": "application/json",
      "User-Agent": expect.stringMatching(/.+/),
    });
    expect(sentBody()).toEqual({ ...EMAIL, to: [EMAIL.to], from: "Saison <onboarding@resend.dev>" });
    expect(timeout).toHaveBeenCalledWith(8000);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("lit la clé et l'expéditeur dans process.env à défaut de binding", async () => {
    mocks.getCloudflareEnv.mockResolvedValue({});
    vi.stubEnv("RESEND_API_KEY", "re_env");
    vi.stubEnv("EMAIL_FROM", "Saison <bonjour@example.com>");
    await sendTransactionalEmail(EMAIL);
    expect(fetchMock.mock.calls[0]![1].headers.Authorization).toBe("Bearer re_env");
    expect(sentBody().from).toBe("Saison <bonjour@example.com>");
  });

  it("renvoie une erreur sans lever ni journaliser de donnée privée", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ message: "only to camille@example.com" }, { status: 403 })
    );
    expect(await sendTransactionalEmail(EMAIL)).toEqual({ ok: false, error: "Resend a répondu 403" });
    fetchMock.mockRejectedValueOnce(new DOMException("Délai dépassé", "TimeoutError"));
    expect(await sendTransactionalEmail(EMAIL)).toEqual({
      ok: false,
      error: "Resend injoignable (TimeoutError)",
    });

    const logs = errorLog.mock.calls.flat().join("\n");
    expect(logs).toContain("403");
    expect(logs).not.toMatch(/re_cf|camille/);
  });
});

describe("modèles d'e-mails", () => {
  const name = `<img src=x onerror="alert('1')"> & Cie`;

  it.each([
    {
      label: "vérification",
      path: "verify-email",
      send: (url: string) => sendVerificationEmail({ to: EMAIL.to, verifyUrl: url }),
    },
    {
      label: "mot de passe",
      path: "reset-password",
      send: (url: string) => sendPasswordResetEmail({ to: EMAIL.to, resetUrl: url }),
    },
  ])("$label : lien présent, HTML échappé, aucun pseudo, version texte lisible", async ({ path, send }) => {
    const url = `https://saison.example/${path}?token=abc&x="><script>`;
    expect(await send(url)).toEqual({ ok: true });

    const { to, subject, html, text } = sentBody();
    expect(to).toEqual([EMAIL.to]);
    expect(subject).toContain("Saison");
    expect(html).not.toMatch(/<img|<script/);
    expect(html).toContain("Bonjour,<br>");
    expect(html).toContain(
      `href="https://saison.example/${path}?token=abc&amp;x=&quot;&gt;&lt;script&gt;"`
    );
    expect(text).toMatch(/^Bonjour,\n/);
    expect(text).toContain(url);
    expect(text).toContain("1 heure");
  });

  it("alertes : une entrée par offre, HTML échappé et lien de gestion", async () => {
    const deal = {
      id: "d1",
      title: `990v6 <script>`,
      brand: "New Balance",
      category: "sneakers",
      sizes: '["41","42"]',
      originalPriceCents: 20000,
      promoPriceCents: 12000,
      lowestPrice30dCents: 15000,
      expiresAt: null,
      status: "published",
    };
    const send = (deals: (typeof deal)[]) =>
      sendAlertDigestEmail({ to: EMAIL.to, name, deals, baseUrl: "https://saison.example" });
    expect(await send([deal, { ...deal, id: "d2", lowestPrice30dCents: 12000, sizes: "[]" }])).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const { to, subject, html, text } = sentBody();
    expect(to).toEqual([EMAIL.to]);
    expect(subject).toBe("2 nouvelles offres pour tes alertes — Saison");
    expect(html).not.toMatch(/<img|<script/);
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt; &amp; Cie");
    for (const content of [html, text]) {
      expect(content).toContain("https://saison.example/deals/d1");
      expect(content).toContain("https://saison.example/deals/d2");
      expect(content).toContain("https://saison.example/profile/alertes");
      expect(content).toMatch(/120\s€/);
      expect(content).toMatch(/−20 % \(Prix le plus bas sur 30 jours : 150\s€\)/);
      expect(content.match(/−\d+ %/g)).toHaveLength(1);
      expect(content.match(/Tailles : 41, 42/g)).toHaveLength(1);
    }

    fetchMock.mockClear();
    await send([deal]);
    expect(sentBody().subject).toBe("Une nouvelle offre pour tes alertes — Saison");
  });

  it("newsletter : confirmation valable 24 h, sans pseudo", async () => {
    const confirmUrl = "https://saison.example/newsletter/confirm?token=abc";
    expect(await sendNewsletterConfirmEmail({ to: EMAIL.to, confirmUrl })).toEqual({ ok: true });
    const { to, subject, html, text } = sentBody();
    expect(to).toEqual([EMAIL.to]);
    expect(subject).toBe("Confirme ton inscription à la newsletter — Saison");
    expect(html).toContain(`href="${confirmUrl}"`);
    for (const content of [html, text]) {
      expect(content).toContain("Bonjour,");
      expect(content).toContain("24 heures");
      expect(content).not.toContain("undefined");
    }
    expect(text).toContain(confirmUrl);
  });

  it("newsletter : offres du jour, HTML échappé et lien de désinscription", async () => {
    const deal = {
      id: "d1",
      title: "990v6 <script>",
      brand: "New Balance",
      category: "sneakers",
      sizes: '["42"]',
      originalPriceCents: 20000,
      promoPriceCents: 12000,
      lowestPrice30dCents: null,
      expiresAt: null,
      status: "published",
    };
    const unsubscribeUrl = "https://saison.example/newsletter/unsubscribe?token=unsub%3Aa%3Ab";
    const send = (deals: (typeof deal)[]) =>
      sendNewsletterDailyEmail({ to: EMAIL.to, deals, baseUrl: "https://saison.example", unsubscribeUrl });
    expect(await send([deal, { ...deal, id: "d2" }])).toEqual({ ok: true });

    const { subject, html, text } = sentBody();
    expect(subject).toBe("Les 2 meilleures offres du jour — Saison");
    expect(html).not.toContain("<script");
    expect(html).toContain(`<a href="${unsubscribeUrl}" style="color:#6F655A">Me désinscrire</a>`);
    expect(text).toContain(`Me désinscrire : ${unsubscribeUrl}`);
    for (const content of [html, text]) {
      expect(content).toContain("https://saison.example/deals/d1");
      expect(content).toContain("https://saison.example/deals/d2");
      expect(content).toMatch(/−40 %/);
    }

    fetchMock.mockClear();
    await send([deal]);
    expect(sentBody().subject).toBe("La meilleure offre du jour — Saison");
  });
});
