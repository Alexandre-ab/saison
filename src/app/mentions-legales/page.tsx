import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { formatLegalField, LEGAL_INFO } from "@/lib/legal-info";

export const metadata: Metadata = {
  title: "Mentions légales — Saison",
  description: "Informations légales et hébergement du site Saison.",
};

const EDITOR_FIELDS = [
  { label: "Éditeur", value: LEGAL_INFO.editorName },
  { label: "Statut juridique", value: LEGAL_INFO.legalStatus },
  { label: "SIRET", value: LEGAL_INFO.siret },
  { label: "Adresse", value: LEGAL_INFO.address },
  { label: "Directeur de la publication", value: LEGAL_INFO.publicationDirector },
];

export default function MentionsLegalesPage() {
  const contactEmail = LEGAL_INFO.contactEmail.trim();

  return (
    <LegalPage
      title="Mentions légales"
      subtitle="Informations réglementaires conformément à l'article 1-1 de la loi n° 2004-575 du 21 juin 2004 (LCEN)."
      updatedAt="22 décembre 2026"
    >
      <section>
        <h2>1. Éditeur du site</h2>
        <ul>
          {EDITOR_FIELDS.map(({ label, value }) => (
            <li key={label}>
              {label} : {formatLegalField(value, label)}
            </li>
          ))}
          <li>
            Contact :{" "}
            {contactEmail ? (
              <a href={`mailto:${contactEmail}`} className="break-all underline underline-offset-2">
                {contactEmail}
              </a>
            ) : (
              formatLegalField(contactEmail, "Contact")
            )}
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Hébergement</h2>
        <p>
          Le site et sa base de données sont hébergés sur l&apos;infrastructure
          cloud de <strong>{LEGAL_INFO.host.name}</strong> ({LEGAL_INFO.host.address} —{" "}
          <a
            href={LEGAL_INFO.host.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            {LEGAL_INFO.host.url}
          </a>
          ) avec stockage de la base de données en Europe de l&apos;Ouest (région
          WEUR).
        </p>
      </section>

      <section>
        <h2>3. Propriété intellectuelle & marques</h2>
        <p>
          L&apos;identité visuelle, le code et les textes originaux de Saison
          sont protégés par le droit d&apos;auteur. Les marques, noms de
          produits et liens marchands éventuellement cités par la communauté
          appartiennent à leurs propriétaires respectifs.
        </p>
      </section>
    </LegalPage>
  );
}
