import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Conditions générales d'utilisation — Saison",
  description: "Règles de publication, modération et utilisation du site Saison.",
};

export default function CguPage() {
  return (
    <LegalPage
      title="Conditions générales d'utilisation"
      subtitle="Règles simples pour garder une communauté mode fiable, utile et agréable."
      updatedAt="18 décembre 2026"
    >
      <section>
        <h2>1. Objet du service</h2>
        <p>
          Saison est une plateforme communautaire de partage et de comparaison
          de bons plans mode, sneakers et accessoires. Saison ne vend aucun
          produit directement et n&apos;intervient pas dans la transaction
          conclue chez le marchand.
        </p>
      </section>

      <section>
        <h2>2. Publication de bons plans & liens marchands</h2>
        <ul>
          <li>
            Les membres s&apos;engagent à publier des offres réelles, avec des
            prix exacts au moment du partage et des liens vers des boutiques
            officielles ou revendeurs légitimes.
          </li>
          <li>
            Les liens affiliés personnels, codes parrainage ou spams ne sont pas
            autorisés : Saison nettoie automatiquement les paramètres tiers et
            peut substituer ses propres liens affiliés pour financer la
            plateforme.
          </li>
          <li>
            En publiant une offre ou un commentaire, vous autorisez Saison à
            l&apos;afficher sur le site. Vous pouvez supprimer vos publications
            et commentaires à tout moment.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Disponibilité des prix & modération</h2>
        <p>
          Les stocks, tailles, codes promo et prix évoluent rapidement chez les
          marchands ; Saison ne garantit pas le maintien d&apos;une offre dans
          le temps. Tout contenu trompeur, illicite ou contraire au respect de
          la communauté peut être modéré ou supprimé.
        </p>
      </section>
    </LegalPage>
  );
}
