import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getCloudflareEnv: vi.fn(),
}));

vi.mock("@/lib/auth-helpers", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/cloudflare", () => ({ getCloudflareEnv: mocks.getCloudflareEnv }));

import { getAdminUser, isAdminEmail, parseAdminEmails } from "./admin";
import { merchantPatchSchema, merchantProgramSchema } from "./admin-schemas";

const camille = { id: "u1", name: "Camille", email: "Camille@Saison.local", emailVerifiedAt: new Date() };

describe("parseAdminEmails / isAdminEmail", () => {
  it("découpe, nettoie et met en minuscules", () => {
    expect(parseAdminEmails(" A@x.fr , b@Y.fr,, ")).toEqual(new Set(["a@x.fr", "b@y.fr"]));
    expect(parseAdminEmails(undefined).size).toBe(0);
  });

  it("compare sans tenir compte de la casse", () => {
    expect(isAdminEmail("CAMILLE@saison.local", "camille@saison.local")).toBe(true);
    expect(isAdminEmail("intrus@saison.local", "camille@saison.local")).toBe(false);
    expect(isAdminEmail("", "")).toBe(false);
  });
});

describe("getAdminUser", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    mocks.getCurrentUser.mockReset();
    mocks.getCloudflareEnv.mockReset().mockResolvedValue(null);
  });

  it("retourne null si personne n'est connecté", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    expect(await getAdminUser()).toBeNull();
  });

  it("utilise ADMIN_EMAILS de Cloudflare en priorité", async () => {
    mocks.getCurrentUser.mockResolvedValue(camille);
    mocks.getCloudflareEnv.mockResolvedValue({ ADMIN_EMAILS: "camille@saison.local" });
    vi.stubEnv("ADMIN_EMAILS", "autre@saison.local");
    expect(await getAdminUser()).toEqual(camille);
  });

  it("refuse une adresse d'admin non vérifiée", async () => {
    mocks.getCurrentUser.mockResolvedValue({ ...camille, emailVerifiedAt: null });
    vi.stubEnv("ADMIN_EMAILS", "camille@saison.local");
    expect(await getAdminUser()).toBeNull();
  });

  it("se replie sur process.env et refuse les non-admins", async () => {
    mocks.getCurrentUser.mockResolvedValue(camille);
    vi.stubEnv("ADMIN_EMAILS", "autre@saison.local");
    expect(await getAdminUser()).toBeNull();
  });
});

describe("merchantProgramSchema", () => {
  const base = { name: "Zalando", domain: "zalando.fr", network: "awin", active: true };

  it("normalise le domaine et vide les champs optionnels", () => {
    const res = merchantProgramSchema.safeParse({
      ...base,
      domain: " https://WWW.Zalando.fr/promo?x=1 ",
      merchantId: "  ",
    });
    expect(res.success).toBe(true);
    expect(res.data).toMatchObject({ domain: "zalando.fr", merchantId: null, templateUrl: null });
  });

  it("rejette un domaine ou un réseau invalide", () => {
    expect(merchantProgramSchema.safeParse({ ...base, domain: "localhost" }).success).toBe(false);
    expect(merchantProgramSchema.safeParse({ ...base, network: "amazon" }).success).toBe(false);
    expect(merchantProgramSchema.safeParse({ ...base, name: "Z" }).success).toBe(false);
  });

  it("exige un modèle https:// pour le réseau custom", () => {
    expect(merchantProgramSchema.safeParse({ ...base, network: "custom" }).success).toBe(false);
    expect(
      merchantProgramSchema.safeParse({
        ...base,
        network: "custom",
        templateUrl: "http://track.example.com/?u={encodedUrl}",
      }).success
    ).toBe(false);
    expect(
      merchantProgramSchema.safeParse({
        ...base,
        network: "custom",
        templateUrl: "https://track.example.com/?u={encodedUrl}",
      }).success
    ).toBe(true);
  });

  it("valide un patch d'activation strictement booléen", () => {
    expect(merchantPatchSchema.safeParse({ active: false }).success).toBe(true);
    expect(merchantPatchSchema.safeParse({ active: "non" }).success).toBe(false);
  });
});

describe("extractShopDomain", () => {
  it("extrait un domaine propre depuis l'URL marchande", async () => {
    const { extractShopDomain } = await import("./admin-queries");
    expect(extractShopDomain("https://WWW.Zalando.fr/nike?utm_source=x")).toBe("zalando.fr");
    expect(extractShopDomain("javascript:alert(1)")).toBeNull();
    expect(extractShopDomain("pas une url")).toBeNull();
  });
});
