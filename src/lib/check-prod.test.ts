import { describe, expect, it } from "vitest";
import {
  evaluateAdminFeedsCheck,
  evaluateGoCheck,
  evaluateHomeCheck,
  extractFirstDealId,
  formatCheckLine,
  normalizeBaseUrl,
} from "./check-prod";

describe("normalizeBaseUrl", () => {
  it("retire le / final et les espaces", () => {
    expect(normalizeBaseUrl("https://saison.example.dev/")).toBe("https://saison.example.dev");
    expect(normalizeBaseUrl("  http://localhost:3000//  ")).toBe("http://localhost:3000");
    expect(normalizeBaseUrl("https://example.com/saison/")).toBe("https://example.com/saison");
  });

  it.each(["", "saison.example.dev", "ftp://example.com", "javascript:alert(1)", "https://"])(
    "refuse « %s »",
    (raw) => {
      expect(() => normalizeBaseUrl(raw)).toThrow("URL invalide");
    }
  );
});

describe("evaluateHomeCheck", () => {
  it("accepte 200 + text/html", () => {
    expect(evaluateHomeCheck(200, "text/html; charset=utf-8").ok).toBe(true);
  });

  it("refuse un autre statut ou un autre type", () => {
    expect(evaluateHomeCheck(500, "text/html")).toMatchObject({ ok: false, detail: expect.stringContaining("500") });
    expect(evaluateHomeCheck(200, "application/json").ok).toBe(false);
    expect(evaluateHomeCheck(200, null)).toMatchObject({ ok: false, detail: expect.stringContaining("absent") });
  });
});

describe("evaluateAdminFeedsCheck", () => {
  it("n'accepte que 200", () => {
    expect(evaluateAdminFeedsCheck(200).ok).toBe(true);
    expect(evaluateAdminFeedsCheck(204).ok).toBe(false);
    expect(evaluateAdminFeedsCheck(500).ok).toBe(false);
  });

  it.each([401, 403])("signale un secret refusé (%i)", (status) => {
    expect(evaluateAdminFeedsCheck(status)).toMatchObject({
      ok: false,
      detail: expect.stringContaining("INGEST_SECRET refusé"),
    });
  });
});

describe("evaluateGoCheck", () => {
  const location = "https://www.boutique.fr/produit?awc=1";

  it("accepte la redirection attendue sans afficher l'URL complète", () => {
    expect(evaluateGoCheck(302, location, "no-referrer", "no-store, max-age=0")).toEqual({
      name: "GET /go/<id>",
      ok: true,
      detail: "302 vers www.boutique.fr",
    });
  });

  it.each([
    ["statut", 307, location, "no-referrer", "no-store"],
    ["Location absente", 302, null, "no-referrer", "no-store"],
    ["Location relative", 302, "/login", "no-referrer", "no-store"],
    ["Location dangereuse", 302, "javascript:alert(1)", "no-referrer", "no-store"],
    ["Referrer-Policy absente", 302, location, null, "no-store"],
    ["Referrer-Policy trompeuse", 302, location, "no-referrer-when-downgrade", "no-store"],
    ["Cache-Control absent", 302, location, "no-referrer", null],
    ["Cache-Control public", 302, location, "no-referrer", "public, max-age=60"],
  ])("refuse : %s", (_label, status, loc, referrer, cache) => {
    expect(evaluateGoCheck(status, loc, referrer, cache).ok).toBe(false);
  });

  it("liste tous les problèmes", () => {
    expect(evaluateGoCheck(404, null, null, null).detail.split(" ; ")).toHaveLength(4);
  });
});

describe("extractFirstDealId", () => {
  it("renvoie le premier id valide", () => {
    expect(extractFirstDealId({ deals: [{ id: "cm123" }, { id: "cm456" }] })).toBe("cm123");
    expect(extractFirstDealId({ deals: [null, { id: 3 }, { id: "" }, { id: "../x" }, { id: "deal-1" }] })).toBe("deal-1");
  });

  it.each([null, undefined, "x", [], {}, { deals: null }, { deals: [] }, { deals: [{}] }, { error: "KO" }])(
    "renvoie null pour %j",
    (payload) => {
      expect(extractFirstDealId(payload)).toBeNull();
    }
  );
});

describe("formatCheckLine", () => {
  it("affiche le verdict, le nom et le détail", () => {
    expect(formatCheckLine({ name: "GET /", ok: true, detail: "200" })).toBe("[OK] GET / — 200");
    expect(formatCheckLine({ name: "GET /", ok: false, detail: "statut 500" })).toBe("[KO] GET / — statut 500");
    expect(formatCheckLine({ name: "GET /", ok: true, detail: "" })).toBe("[OK] GET /");
  });
});
