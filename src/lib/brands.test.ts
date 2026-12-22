import { describe, expect, it } from "vitest";
import { findBrandBySlug, slugifyBrand } from "./brands";

describe("slugifyBrand", () => {
  it.each([
    ["New Balance", "new-balance"],
    ["Comme des Garçons", "comme-des-garcons"],
    ["  A.P.C.  ", "a-p-c"],
    ["H&M", "h-m"],
    ["Église — Été", "eglise-ete"],
    ["1017 ALYX 9SM", "1017-alyx-9sm"],
    ["!!!", ""],
    ["無印良品", ""],
  ])("%s → « %s »", (name, slug) => {
    expect(slugifyBrand(name)).toBe(slug);
  });
});

describe("findBrandBySlug", () => {
  const brands = ["Asics", "NIKE", "Nike", "無印良品"];

  it("retrouve la marque d'origine, la première si plusieurs partagent le slug", () => {
    expect(findBrandBySlug("asics", brands)).toBe("Asics");
    expect(findBrandBySlug("nike", brands)).toBe("NIKE");
  });

  it.each(["", "adidas", "Nike", "nike-", "../nike"])("refuse « %s »", (slug) => {
    expect(findBrandBySlug(slug, brands)).toBeNull();
  });
});
