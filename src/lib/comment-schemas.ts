import { z } from "zod";

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(2, "Ton commentaire doit contenir au moins 2 caractères.")
    .max(600, "Ton commentaire ne doit pas dépasser 600 caractères."),
});
