/** Nombre d'offres publiées à partir duquel un membre publie sans validation. */
export const TRUSTED_MEMBER_MIN_DEALS = 3;

/** Offres en attente de validation au plus par membre. */
export const MAX_PENDING_DEALS_PER_USER = 5;

export function getInitialDealStatus(
  publishedDealsCount: number,
  isAdmin: boolean
): "published" | "pending" {
  return isAdmin || publishedDealsCount >= TRUSTED_MEMBER_MIN_DEALS ? "published" : "pending";
}
