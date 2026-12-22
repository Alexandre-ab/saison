import { describe, expect, it } from "vitest";
import { getInitialDealStatus } from "./moderation";

describe("getInitialDealStatus", () => {
  it("met en attente un membre avec moins de 3 offres publiées", () => {
    for (const count of [0, 1, 2]) expect(getInitialDealStatus(count, false)).toBe("pending");
  });

  it("publie directement à partir de 3 offres publiées", () => {
    for (const count of [3, 4, 50]) expect(getInitialDealStatus(count, false)).toBe("published");
  });

  it("publie toujours directement pour un admin", () => {
    expect(getInitialDealStatus(0, true)).toBe("published");
  });
});
