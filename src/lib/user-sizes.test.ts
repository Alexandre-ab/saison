import { describe, expect, it } from "vitest";
import { SIZES_BY_CATEGORY } from "./deals";
import {
  ALL_USER_SIZES,
  formatMySizesLabel,
  parseUserSizes,
  resolveEffectiveUserSizes,
  userSizesSchema,
} from "./user-sizes";

describe("ALL_USER_SIZES", () => {
  it("couvre toutes les tailles des catégories, sans doublon", () => {
    expect(new Set(ALL_USER_SIZES)).toEqual(new Set(Object.values(SIZES_BY_CATEGORY).flat()));
    expect(new Set(ALL_USER_SIZES).size).toBe(ALL_USER_SIZES.length);
    expect(ALL_USER_SIZES).toEqual(expect.arrayContaining(["36", "47", "XS", "XXL", "Taille unique"]));
  });
});

describe("userSizesSchema", () => {
  it("dédoublonne et range les tailles dans l'ordre du profil", () => {
    expect(userSizesSchema.parse(["M", "42", "M", "42"])).toEqual(["42", "M"]);
    expect(userSizesSchema.parse([])).toEqual([]);
    expect(userSizesSchema.parse([...ALL_USER_SIZES])).toEqual(ALL_USER_SIZES);
  });

  it("refuse les tailles inconnues, les autres types et plus de 20 valeurs", () => {
    for (const input of [null, undefined, "42", [42], ["48"], ["m"], ["42", "%"], Array(21).fill("42")]) {
      expect(userSizesSchema.safeParse(input).success, JSON.stringify(input)).toBe(false);
    }
  });
});

describe("parseUserSizes", () => {
  it("ignore un JSON invalide et les tailles inconnues", () => {
    expect(parseUserSizes('["M","42","99"]')).toEqual(["42", "M"]);
    expect(parseUserSizes("oups")).toEqual([]);
    expect(parseUserSizes("[]")).toEqual([]);
  });
});

describe("resolveEffectiveUserSizes", () => {
  const userSizes = ["42", "M"];

  it("applique les tailles du profil par défaut", () => {
    expect(resolveEffectiveUserSizes({ userSizes })).toEqual(["42", "M"]);
    expect(resolveEffectiveUserSizes({ userSizes: [] })).toEqual([]);
  });

  it("s'efface devant une taille explicite ou la désactivation", () => {
    expect(resolveEffectiveUserSizes({ userSizes, explicitSize: "44" })).toEqual([]);
    expect(resolveEffectiveUserSizes({ userSizes, disableMySizes: true })).toEqual([]);
  });
});

describe("formatMySizesLabel", () => {
  it("montre deux tailles au plus", () => {
    expect(formatMySizesLabel(["42"])).toBe("Ma taille (42)");
    expect(formatMySizesLabel(["42", "M"])).toBe("Ma taille (42, M)");
    expect(formatMySizesLabel(["42", "43", "M"])).toBe("Ma taille (42, 43…)");
  });
});
