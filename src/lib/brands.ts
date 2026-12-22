import { normalize } from "@/lib/feed-filters";

/** « Comme des Garçons » → `comme-des-garcons`. Vide si le nom ne contient ni lettre latine ni chiffre. */
export function slugifyBrand(name: string): string {
  return normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function findBrandBySlug(slug: string, brands: readonly string[]): string | null {
  if (!slug) return null;
  return brands.find((brand) => slugifyBrand(brand) === slug) ?? null;
}
