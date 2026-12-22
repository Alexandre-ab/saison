import { z } from "zod";

export const REPORT_REASONS = [
  { value: "spam", label: "Spam" },
  { value: "broken_link", label: "Lien cassé" },
  { value: "wrong_price", label: "Prix faux" },
  { value: "expired", label: "Offre expirée" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS.map((item) => item.value), {
    message: "Motif de signalement invalide.",
  }),
});

/** Nombre de signalements à partir duquel l'offre repasse en attente de validation. */
export const REPORT_HIDE_THRESHOLD = 5;

export function shouldAutoHideDeal(reportCount: number): boolean {
  return reportCount >= REPORT_HIDE_THRESHOLD;
}

/** Nombre de signalements « expiré » à partir duquel l'offre est marquée comme expirée. */
export const REPORT_EXPIRE_THRESHOLD = 3;

export function shouldAutoExpireDeal(expiredReportCount: number): boolean {
  return expiredReportCount >= REPORT_EXPIRE_THRESHOLD;
}

/** Répartition lisible des motifs (ex. « Spam × 2 · Prix faux × 1 »), sans les motifs absents. */
export function formatReportReasons(reasons: string[]): string {
  return REPORT_REASONS.map(({ value, label }) => ({
    label,
    count: reasons.filter((reason) => reason === value).length,
  }))
    .filter(({ count }) => count > 0)
    .map(({ label, count }) => `${label} × ${count}`)
    .join(" · ");
}
