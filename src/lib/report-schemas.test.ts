import { describe, expect, it } from "vitest";
import {
  formatReportReasons,
  REPORT_HIDE_THRESHOLD,
  reportSchema,
  shouldAutoHideDeal,
} from "./report-schemas";

describe("reportSchema", () => {
  it("accepte les 4 motifs prévus", () => {
    for (const reason of ["spam", "broken_link", "wrong_price", "expired"]) {
      expect(reportSchema.safeParse({ reason }).success).toBe(true);
    }
  });

  it("refuse tout autre motif", () => {
    for (const input of [null, {}, { reason: "" }, { reason: "Spam" }, { reason: ["spam"] }]) {
      expect(reportSchema.safeParse(input).success).toBe(false);
    }
  });
});

describe("shouldAutoHideDeal", () => {
  it("masque l'offre à partir de 5 signalements", () => {
    expect(REPORT_HIDE_THRESHOLD).toBe(5);
    expect([0, 1, 4, 5, 6].map(shouldAutoHideDeal)).toEqual([false, false, false, true, true]);
  });
});

describe("formatReportReasons", () => {
  it("regroupe les motifs avec leur libellé et omet les absents", () => {
    expect(formatReportReasons(["expired", "spam", "expired"])).toBe("Spam × 1 · Offre expirée × 2");
    expect(formatReportReasons([])).toBe("");
  });
});
