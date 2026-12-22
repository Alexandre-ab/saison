/**
 * Informations affichées sur `/mentions-legales` et `/confidentialite`.
 *
 * ÉDITEUR : le propriétaire du site remplit lui-même ces champs, avec ses vraies informations.
 * Ne jamais les deviner ni mettre de valeur d'exemple : un champ vide affiche « À compléter ».
 */
export const LEGAL_INFO = {
  /** Nom et prénom, ou raison sociale. À remplir par le propriétaire. */
  editorName: "",
  /** Statut juridique. À remplir par le propriétaire. */
  legalStatus: "",
  /** Numéro SIRET. À remplir par le propriétaire. */
  siret: "",
  /** Adresse postale. À remplir par le propriétaire. */
  address: "",
  /** E-mail de contact, aussi utilisé pour les demandes RGPD. À remplir par le propriétaire. */
  contactEmail: "",
  /** Nom du directeur de la publication. À remplir par le propriétaire. */
  publicationDirector: "",

  /** Hébergeur : informations publiques. */
  host: {
    name: "Cloudflare, Inc.",
    address: "101 Townsend St, San Francisco, CA 94107, États-Unis",
    url: "https://www.cloudflare.com",
  },
};

export const LEGAL_FIELD_PLACEHOLDER = "À compléter dans src/lib/legal-info.ts";

/** Valeur nettoyée, ou mention « À compléter » si vide. `label` nomme le champ à l'appel, sans être affiché. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function formatLegalField(value: string, label: string): string {
  return value.trim() || LEGAL_FIELD_PLACEHOLDER;
}
