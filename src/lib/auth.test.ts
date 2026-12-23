import { describe, expect, it } from "vitest";
import { getSafeCallbackUrl, loginSchema, registerSchema } from "./auth-schemas";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("hashe et vérifie un mot de passe avec un sel unique", () => {
    const hashA = hashPassword("super-secret-123");
    const hashB = hashPassword("super-secret-123");

    expect(hashA).not.toBe(hashB);
    expect(verifyPassword("super-secret-123", hashA)).toBe(true);
    expect(verifyPassword("mauvais-mdp", hashA)).toBe(false);
    expect(verifyPassword("super-secret-123", "hash-corrompu")).toBe(false);
  });

  it("a une empreinte factice de même forme qu'une vraie, et refuse celle des comptes démo", () => {
    const shape = /^[0-9a-f]{32}:[0-9a-f]{128}$/;
    expect(hashPassword("x")).toMatch(shape);
    expect(DUMMY_PASSWORD_HASH).toMatch(shape);
    expect(verifyPassword("saison123", "disabled:seed-account-no-login")).toBe(false);
  });
});

describe("auth schemas", () => {
  it("valide et normalise une inscription", () => {
    const res = registerSchema.safeParse({
      name: "  Camille  ",
      email: "  CAMILLE@Example.com ",
      password: "password123",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.name).toBe("Camille");
      expect(res.data.email).toBe("camille@example.com");
    }
  });

  it("rejette un mot de passe trop court ou un email invalide", () => {
    expect(
      loginSchema.safeParse({ email: "pas-un-email", password: "short" }).success
    ).toBe(false);
  });

  it("n'autorise que les redirections locales sûres", () => {
    expect(getSafeCallbackUrl("/deals/new")).toBe("/deals/new");
    expect(getSafeCallbackUrl("/profile?tab=favorites")).toBe(
      "/profile?tab=favorites"
    );
    expect(getSafeCallbackUrl("https://evil.com")).toBe("/");
    expect(getSafeCallbackUrl("//evil.com")).toBe("/");
    expect(getSafeCallbackUrl("/\\evil.com")).toBe("/");
    expect(getSafeCallbackUrl(undefined)).toBe("/");
  });
});
