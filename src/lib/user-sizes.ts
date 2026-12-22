import { z } from "zod";
import { parseSizes, SIZES_BY_CATEGORY } from "@/lib/deals";

/** Tailles proposées dans le profil, par groupe (déduites de `SIZES_BY_CATEGORY`). */
export const USER_SIZE_GROUPS: readonly { label: string; sizes: readonly string[] }[] = [
  { label: "Chaussures", sizes: SIZES_BY_CATEGORY.sneakers },
  {
    label: "Vêtements",
    sizes: Array.from(
      new Set([
        ...SIZES_BY_CATEGORY.streetwear,
        ...SIZES_BY_CATEGORY.luxe,
        ...SIZES_BY_CATEGORY.sport,
      ])
    ),
  },
  { label: "Accessoires", sizes: SIZES_BY_CATEGORY.accessoires },
];

export const ALL_USER_SIZES: readonly string[] = USER_SIZE_GROUPS.flatMap((group) => group.sizes);

const MAX_USER_SIZES = 20;

/** Sans doublon, dans l'ordre du profil, valeurs inconnues écartées. */
function normalizeUserSizes(sizes: readonly string[]): string[] {
  return ALL_USER_SIZES.filter((size) => sizes.includes(size));
}

export const userSizesSchema = z
  .array(z.string().refine((size) => ALL_USER_SIZES.includes(size), "Taille inconnue."), {
    message: "Liste de tailles invalide.",
  })
  .max(MAX_USER_SIZES, `Choisis ${MAX_USER_SIZES} tailles au maximum.`)
  .transform(normalizeUserSizes);

/** Lit `User.sizes` (tableau JSON) en ignorant les tailles qui ne sont plus proposées. */
export function parseUserSizes(raw: string): string[] {
  return normalizeUserSizes(parseSizes(raw));
}

/** Tailles du profil à appliquer au fil : aucune si une taille est choisie ou le filtre désactivé. */
export function resolveEffectiveUserSizes({
  userSizes,
  explicitSize,
  disableMySizes = false,
}: {
  userSizes: readonly string[];
  explicitSize?: string;
  disableMySizes?: boolean;
}): string[] {
  return explicitSize || disableMySizes ? [] : [...userSizes];
}

const MAX_LABEL_SIZES = 2;

/** Libellé court de la puce du fil, ex. « Ma taille (42, M…) ». */
export function formatMySizesLabel(sizes: readonly string[]): string {
  const more = sizes.length > MAX_LABEL_SIZES ? "…" : "";
  return `Ma taille (${sizes.slice(0, MAX_LABEL_SIZES).join(", ")}${more})`;
}
