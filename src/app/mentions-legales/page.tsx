import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Mentions légales — Saison",
  description: "Informations légales et hébergement du site Saison.",
};

export default function MentionsLegalesPage() {
  return (
    <LegalPage
      title="Mentions légales"
      subtitle="Informations réglementaires conformément à l'article 6 de la loi n° 2004-575 du 21 juin 2004 (LCEN)."
      updatedAt="18 décembre 2026"
    >
      <section>
        <h2>1. Éditeur du site</h2>
        <p>
          Le site <strong>Saison</strong> est édité à titre personnel / projet
          indépendant en France. Les coordonnées professionnelles (raison
          sociale, numéro SIRET et adresse) sont complétées avant toute activité
          commerciale d&apos;affiliation.
        </p>
        <ul>
          <li>Directeur de la publication : Équipe éditoriale Saison</li>
          <li>Contact : contact@saison-mode.fr (à remplacer par votre adresse)</li>
        </ul>
      </section>

      <section>
        <h2>2. Hébergement</h2>
        <p>
          Le site et sa base de données sont hébergés sur l&apos;infrastructure
          cloud de <strong>Cloudflare, Inc.</strong> (101 Townsend St, San
          Francisco, CA 94107, États-Unis) avec stockage de la base de données en
          Europe de l&apos;Ouest (région WEUR).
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
