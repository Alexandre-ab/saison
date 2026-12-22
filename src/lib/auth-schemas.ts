import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse email invalide."),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
    .max(100, "Mot de passe trop long."),
});

export const registerSchema = loginSchema.extend({
  name: z
    .string()
    .trim()
    .min(2, "Le pseudo doit contenir au moins 2 caractères.")
    .max(40, "Le pseudo ne doit pas dépasser 40 caractères."),
  turnstileToken: z.string().optional(),
});

/** Même réponse que l'e-mail soit libre ou déjà pris : ne révèle pas l'existence d'un compte. */
export const REGISTER_NEUTRAL_MESSAGE =
  "Si cette adresse est disponible, ton compte a été créé. Tu peux maintenant te connecter.";

/** Même réponse que le compte existe ou non. */
export const FORGOT_PASSWORD_NEUTRAL_MESSAGE =
  "Si un compte existe avec cette adresse, un lien valable 1 heure vient de lui être envoyé. Pense à vérifier tes courriers indésirables.";

/** Code d'erreur Auth.js renvoyé au formulaire quand la connexion est limitée. */
export const RATE_LIMITED_CODE = "rate_limited";

export function getSafeCallbackUrl(value: string | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/";
  }
  try {
    const parsed = new URL(value, "https://saison.local");
    if (parsed.origin !== "https://saison.local") return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}
