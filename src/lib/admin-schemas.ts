import { z } from "zod";
import { normalizeDomain } from "@/lib/affiliate";

export const AFFILIATE_NETWORKS = ["awin", "skimlinks", "utm", "custom"] as const;

const DOMAIN_RE = /^[a-z0-9.-]+\.[a-z]{2,}$/;

function toHostname(raw: string): string {
  const value = raw.trim();
  try {
    return new URL(value.includes("://") ? value : `https://${value}`).hostname;
  } catch {
    return value;
  }
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum.`)
    .optional()
    .nullable()
    .transform((value) => value || null);

export const merchantProgramSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Le nom doit contenir au moins 2 caractères.")
      .max(60, "Le nom ne doit pas dépasser 60 caractères."),
    domain: z
      .string()
      .max(253, "Domaine trop long.")
      .transform((value) => normalizeDomain(toHostname(value)))
      .refine((value) => DOMAIN_RE.test(value), "Domaine invalide (ex. zalando.fr)."),
    network: z.enum(AFFILIATE_NETWORKS, { message: "Réseau d'affiliation inconnu." }),
    merchantId: optionalText(80),
    publisherId: optionalText(80),
    templateUrl: optionalText(500).refine(
      (value) => value === null || (value.startsWith("https://") && URL.canParse(value)),
      "Le modèle d'URL doit commencer par https://."
    ),
    active: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.network === "custom" && !data.templateUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["templateUrl"],
        message: "Un modèle d'URL est requis pour un programme personnalisé.",
      });
    }
  });

export const merchantPatchSchema = z.object({
  active: z.boolean({ message: "Le statut actif doit être un booléen." }),
});

export type MerchantProgramInput = z.infer<typeof merchantProgramSchema>;
