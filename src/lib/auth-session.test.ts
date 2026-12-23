import type { NextAuthConfig, Session, User } from "next-auth";
import type { JWT } from "next-auth/jwt";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

type Authorize = (credentials: Record<string, unknown>) => Promise<User | null>;

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getPrisma: vi.fn(),
  verifyPassword: vi.fn(),
  config: undefined as unknown,
  authorize: undefined as unknown,
}));
// Auth.js ne se charge pas hors de Next.js : on récupère seulement la configuration de `src/auth.ts`
vi.mock("next-auth", () => ({
  default: (config: unknown) => {
    mocks.config = config;
    return { auth: mocks.auth };
  },
  CredentialsSignin: class extends Error {},
}));
vi.mock("next-auth/providers/credentials", () => ({
  default: (options: { authorize: unknown }) => {
    mocks.authorize = options.authorize;
    return options;
  },
}));
vi.mock("@/lib/cloudflare", () => ({ getCloudflareEnv: async () => null }));
vi.mock("@/lib/prisma", () => ({ getPrisma: mocks.getPrisma }));
vi.mock("@/lib/password", async (importOriginal) => {
  const original = await importOriginal<typeof import("./password")>();
  mocks.verifyPassword.mockImplementation(original.verifyPassword);
  return { ...original, verifyPassword: mocks.verifyPassword };
});

import { POST as resetPassword } from "@/app/api/auth/reset-password/route";
import { getCurrentUser } from "./auth-helpers";
import { issueAuthToken } from "./auth-tokens";
import { DUMMY_PASSWORD_HASH, hashPassword } from "./password";
import { createTestDb } from "./test-db";

const EMAIL = "camille@example.com";
const PASSWORD = "mot-de-passe-1";
let db: ReturnType<typeof createTestDb>;

beforeAll(() => {
  db = createTestDb();
});
afterAll(() => db?.cleanup());

beforeEach(async () => {
  mocks.getPrisma.mockResolvedValue(db.prisma);
  mocks.verifyPassword.mockClear();
  await db.prisma.user.deleteMany();
  await db.prisma.user.create({
    data: { id: "u1", name: "Camille", email: EMAIL, passwordHash: hashPassword(PASSWORD) },
  });
});

const login = (email: string, password: string) =>
  (mocks.authorize as Authorize)({ email, password });
const openSession = (sessionVersion?: number, id = "u1") =>
  mocks.auth.mockResolvedValue({ user: { id, sessionVersion } });

describe("connexion", () => {
  it("vérifie aussi un mot de passe quand l'e-mail est inconnu", async () => {
    expect(await login("inconnu@example.com", PASSWORD)).toBeNull();
    expect(mocks.verifyPassword).toHaveBeenCalledExactlyOnceWith(PASSWORD, DUMMY_PASSWORD_HASH);
  });

  it("transmet la version de session jusqu'à `session.user`", async () => {
    expect(await login(EMAIL, "mauvais-mot-de-passe")).toBeNull();
    const user = await login(EMAIL, PASSWORD);
    expect(user).toEqual({ id: "u1", name: "Camille", email: EMAIL, sessionVersion: 1 });

    const { callbacks } = mocks.config as NextAuthConfig;
    type JwtParams = Parameters<NonNullable<NonNullable<typeof callbacks>["jwt"]>>[0];
    type SessionParams = Parameters<NonNullable<NonNullable<typeof callbacks>["session"]>>[0];
    const token = (await callbacks!.jwt!({ token: {}, user } as JwtParams)) as JWT;
    expect(token).toEqual({ id: "u1", sessionVersion: 1 });
    const session = (await callbacks!.session!({ session: { user: {} }, token } as SessionParams)) as Session;
    expect(session.user).toEqual({ id: "u1", sessionVersion: 1 });
  });
});

describe("getCurrentUser", () => {
  it("relit le membre en base", async () => {
    openSession(1);
    expect(await getCurrentUser()).toEqual({
      id: "u1",
      name: "Camille",
      email: EMAIL,
      emailVerifiedAt: null,
      sessionVersion: 1,
      sizes: "[]",
    });
  });

  it("refuse une session absente, un compte supprimé ou une autre version", async () => {
    mocks.auth.mockResolvedValue(null);
    expect(await getCurrentUser()).toBeNull();
    openSession(1, "supprime");
    expect(await getCurrentUser()).toBeNull();
    openSession(2);
    expect(await getCurrentUser()).toBeNull();
  });

  it("accepte une session sans version tant que le compte est en version 1", async () => {
    openSession(undefined);
    expect(await getCurrentUser()).not.toBeNull();
    await db.prisma.user.update({ where: { id: "u1" }, data: { sessionVersion: 2 } });
    expect(await getCurrentUser()).toBeNull();
  });

  it("changer de mot de passe ferme les sessions ouvertes, pas les suivantes", async () => {
    openSession(1);
    const token = await issueAuthToken(db.prisma, "u1", "reset_password");
    if (token.throttled) throw new Error("jeton refusé");
    const res = await resetPassword(
      new Request("https://saison.example/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: token.rawToken, password: "nouveau-mot-de-passe" }),
      })
    );
    expect(res.status).toBe(200);
    expect(await getCurrentUser()).toBeNull();

    openSession((await login(EMAIL, "nouveau-mot-de-passe"))?.sessionVersion);
    expect(await getCurrentUser()).toMatchObject({ id: "u1", sessionVersion: 2 });
  });
});
