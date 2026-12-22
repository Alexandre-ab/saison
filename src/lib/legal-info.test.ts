import { describe, expect, it } from "vitest";
import { formatLegalField, LEGAL_INFO } from "./legal-info";

describe("formatLegalField", () => {
  it("retourne la valeur sans espaces superflus", () => {
    expect(formatLegalField("  Valeur  ", "Éditeur")).toBe("Valeur");
  });

  it("signale un champ vide ou composé d'espaces", () => {
    const placeholder = "À compléter dans src/lib/legal-info.ts";
    expect(formatLegalField("", "SIRET")).toBe(placeholder);
    expect(formatLegalField(" \n ", "SIRET")).toBe(placeholder);
  });
});

describe("LEGAL_INFO", () => {
  // Pas de contrôle « champ vide » : le propriétaire doit pouvoir les remplir sans casser les tests
  it("ne contient ni valeur d'exemple ni ancienne adresse inventée", () => {
    const { host, ...editor } = LEGAL_INFO;
    for (const value of Object.values(editor)) {
      expect(value).not.toMatch(/saison-mode\.fr|example\.|exemple|à remplacer/i);
    }
    expect(host).toEqual({
      name: "Cloudflare, Inc.",
      address: "101 Townsend St, San Francisco, CA 94107, États-Unis",
      url: "https://www.cloudflare.com",
    });
  });
});
