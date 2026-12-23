import { describe, expect, it } from "vitest";
import { getInitialDealStatus, MAX_PENDING_DEALS_PER_USER } from "./moderation";

describe("getInitialDealStatus", () => {
  it("met en attente un membre avec moins de 3 offres publiées", () => {
    for (const count of [0, 1, 2]) expect(getInitialDealStatus(count, false)).toBe("pending");
  });

  it("publie directement à partir de 3 offres publiées", () => {
    for (const count of [3, 4, 50]) expect(getInitialDealStatus(count, false)).toBe("published");
  });

  it("limite un membre à 5 offres en attente", () => {
    expect(MAX_PENDING_DEALS_PER_USER).toBe(5);
  });

  it("publie toujours directement pour un admin", () => {
    expect(getInitialDealStatus(0, true)).toBe("published");
  });
});
