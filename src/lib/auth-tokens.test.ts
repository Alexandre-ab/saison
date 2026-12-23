import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ sendVerificationEmail: vi.fn(), sendPasswordResetEmail: vi.fn() }));
vi.mock("@/lib/email", () => mocks);

import {
  AUTH_TOKEN_COOLDOWN_MS,
  AUTH_TOKEN_TTL_MS,
  consumeAuthToken,
  forgotPasswordSchema,
  generateRawAuthToken,
  hashAuthToken,
  issueAuthToken,
  resetPasswordSchema,
  sendAuthLink,
  verifyEmailSchema,
  type AuthTokenPurpose,
} from "./auth-tokens";
import { createTestDb } from "./test-db";

describe("jetons et schémas", () => {
  it("génère des jetons uniques et une empreinte SHA-256", () => {
    const raw = generateRawAuthToken();
    expect(raw).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateRawAuthToken()).not.toBe(raw);
    expect(hashAuthToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("valide les requêtes", () => {
    const token = generateRawAuthToken();
    expect(forgotPasswordSchema.parse({ email: " CAMILLE@Example.com " }).email).toBe("camille@example.com");
    expect(forgotPasswordSchema.safeParse({ email: "camille" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token, password: "12345678" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ token, password: "1234567" }).success).toBe(false);
    expect(verifyEmailSchema.safeParse({ token }).success).toBe(true);
    for (const invalid of [undefined, "", "court", `${token}x`, `${token}\n`, [token]]) {
      expect(verifyEmailSchema.safeParse({ token: invalid }).success).toBe(false);
    }
    expect(verifyEmailSchema.safeParse(null).error?.issues[0]?.message).toBe("Requête invalide.");
  });
});

describe("jetons sur une vraie base SQLite", () => {
  const NOW = new Date("2026-12-23T10:00:00.000Z");
  const later = (ms: number) => new Date(NOW.getTime() + ms);
  let db: ReturnType<typeof createTestDb>;
  const issue = async (userId: string, purpose: AuthTokenPurpose, now: Date) => {
    const token = await issueAuthToken(db.prisma, userId, purpose, now);
    if (token.throttled) throw new Error("jeton refusé");
    return token;
  };

  beforeAll(async () => {
    db = createTestDb();
    await db.prisma.user.createMany({
      data: ["user", "other"].map((id) => ({
        id,
        name: id,
        email: `${id}@example.com`,
        passwordHash: "x",
      })),
    });
  });
  afterAll(() => db?.cleanup());

  beforeEach(async () => {
    await db.prisma.authToken.deleteMany();
    mocks.sendVerificationEmail.mockReset().mockResolvedValue({ ok: true });
    mocks.sendPasswordResetEmail.mockReset().mockResolvedValue({ ok: true });
  });
  afterEach(() => vi.restoreAllMocks());

  it("n'enregistre que l'empreinte, avec une expiration à 1 h", async () => {
    const { rawToken, expiresAt } = await issue("user", "verify_email", NOW);
    expect(expiresAt).toEqual(later(60 * 60 * 1000));

    const rows = await db.prisma.authToken.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tokenHash: hashAuthToken(rawToken), expiresAt, usedAt: null });
    expect(JSON.stringify(rows)).not.toContain(rawToken);
  });

  it("ne sert qu'une fois", async () => {
    const { rawToken } = await issue("user", "verify_email", NOW);
    expect(await consumeAuthToken(db.prisma, rawToken, "verify_email", NOW)).toEqual({
      ok: true,
      userId: "user",
    });
    expect((await db.prisma.authToken.findFirstOrThrow()).usedAt).toEqual(NOW);
    expect(await consumeAuthToken(db.prisma, rawToken, "verify_email", later(1))).toEqual({ ok: false });
  });

  it("n'accepte qu'une seule de plusieurs utilisations simultanées", async () => {
    const { rawToken } = await issue("user", "reset_password", NOW);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => consumeAuthToken(db.prisma, rawToken, "reset_password", NOW))
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
  });

  it("expire au bout d'une heure exactement", async () => {
    const { rawToken } = await issue("user", "verify_email", NOW);
    expect(
      await consumeAuthToken(db.prisma, rawToken, "verify_email", later(AUTH_TOKEN_TTL_MS))
    ).toEqual({ ok: false });
    expect(
      (await consumeAuthToken(db.prisma, rawToken, "verify_email", later(AUTH_TOKEN_TTL_MS - 1))).ok
    ).toBe(true);
  });

  it("refuse un jeton inconnu ou prévu pour un autre usage, sans le consommer", async () => {
    const { rawToken } = await issue("user", "verify_email", NOW);
    expect(await consumeAuthToken(db.prisma, generateRawAuthToken(), "verify_email", NOW)).toEqual({
      ok: false,
    });
    expect(await consumeAuthToken(db.prisma, rawToken, "reset_password", NOW)).toEqual({ ok: false });
    expect((await consumeAuthToken(db.prisma, rawToken, "verify_email", NOW)).ok).toBe(true);
  });

  it("une réémission révoque l'ancien jeton, sans toucher aux autres usages ni aux autres membres", async () => {
    const old = await issue("user", "reset_password", NOW);
    const verify = await issue("user", "verify_email", NOW);
    const other = await issue("other", "reset_password", NOW);
    const reissuedAt = later(AUTH_TOKEN_COOLDOWN_MS);
    const fresh = await issue("user", "reset_password", reissuedAt);

    expect((await consumeAuthToken(db.prisma, old.rawToken, "reset_password", reissuedAt)).ok).toBe(false);
    expect((await consumeAuthToken(db.prisma, fresh.rawToken, "reset_password", reissuedAt)).ok).toBe(true);
    expect((await consumeAuthToken(db.prisma, verify.rawToken, "verify_email", NOW)).ok).toBe(true);
    expect((await consumeAuthToken(db.prisma, other.rawToken, "reset_password", NOW)).ok).toBe(true);
  });

  it("moins de 2 min après, ne réémet rien et garde l'ancien lien valable", async () => {
    const { rawToken } = await issue("user", "reset_password", NOW);
    const soon = later(AUTH_TOKEN_COOLDOWN_MS - 1);
    expect(await issueAuthToken(db.prisma, "user", "reset_password", soon)).toEqual({ throttled: true });
    expect(await db.prisma.authToken.count()).toBe(1);
    expect((await consumeAuthToken(db.prisma, rawToken, "reset_password", soon)).ok).toBe(true);
    // Même après usage du lien
    expect(await issueAuthToken(db.prisma, "user", "reset_password", soon)).toEqual({ throttled: true });
  });

  it("n'envoie qu'un e-mail pour deux demandes rapprochées", async () => {
    const user = { id: "user", email: "user@example.com" };
    const send = () => sendAuthLink(db.prisma, user, "reset_password", "https://saison.example");
    expect(await send()).toEqual({ ok: true });
    expect(await send()).toEqual({ ok: false, throttled: true });
    expect(mocks.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
  });

  it("envoie le bon lien, avec un jeton utilisable", async () => {
    const user = { id: "user", email: "user@example.com" };
    const base = "https://saison.example";
    expect(await sendAuthLink(db.prisma, user, "verify_email", base)).toEqual({ ok: true });
    expect(await sendAuthLink(db.prisma, user, "reset_password", base)).toEqual({ ok: true });

    const verify = mocks.sendVerificationEmail.mock.calls[0]![0];
    const reset = mocks.sendPasswordResetEmail.mock.calls[0]![0];
    expect(verify.to).toBe(user.email);
    expect(verify.verifyUrl).toMatch(/^https:\/\/saison\.example\/verify-email\?token=/);
    expect(reset.resetUrl).toMatch(/^https:\/\/saison\.example\/reset-password\?token=/);
    const rawToken = new URL(reset.resetUrl).searchParams.get("token")!;
    expect((await consumeAuthToken(db.prisma, rawToken, "reset_password")).ok).toBe(true);
  });

  it("ne lève pas d'erreur si le jeton ne peut pas être créé", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue(undefined);
    const ghost = { id: "absent", email: "x@example.com" };
    expect((await sendAuthLink(db.prisma, ghost, "verify_email", "https://saison.example")).ok).toBe(false);
    expect(mocks.sendVerificationEmail).not.toHaveBeenCalled();
    expect(log.mock.calls.flat().join()).not.toContain(ghost.email);
  });
});
