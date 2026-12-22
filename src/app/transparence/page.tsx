import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Transparence & Classement — Saison",
  description:
    "Comment Saison se rémunère par affiliation et comment fonctionne le classement communautaire des bons plans.",
};

export default function TransparencePage() {
  return (
    <LegalPage
      title="Comment Saison se rémunère & fonctionne le classement"
      subtitle="Saison est gratuit pour la communauté. Voici exactement comment le site est financé et comment les offres sont classées."
      updatedAt="22 décembre 2026"
    >
      <section>
        <h2>1. Rémunération par affiliation (sans surcoût pour vous)</h2>
        <p>
          Lorsque vous cliquez sur <strong>« Voir le deal »</strong>, Saison peut
          vous rediriger via un lien affilié (réseaux partenaires tels que Awin,
          Skimlinks, Impact ou programmes marchands directs). Si vous effectuez
          un achat sur la boutique, le marchand peut reverser une commission à
          Saison. Le prix que vous payez reste strictement identique.
        </p>
        <p className="mt-3">
          Conformément à l&apos;<strong>article L.111-7 du Code de la
          consommation</strong>, nous précisons que cette rémunération
          n&apos;a <strong>aucune influence sur le classement</strong> : une offre
          avec lien affilié et une offre sans lien affilié sont classées selon les
          mêmes critères.
        </p>
      </section>

      <section>
        <h2>2. Critères de classement des offres</h2>
        <ul>
          <li>
            <strong>Température communautaire (médaillon)</strong> : reflète
            uniquement les votes Chaud et Froid des membres inscrits (1 compte =
            1 vote par offre, modifiable ou annulable).
          </li>
          <li>
            <strong>« Tendances » (tri par défaut) et « Tops du moment »</strong> :
            score de fraîcheur qui divise la température par un facteur croissant
            avec l&apos;ancienneté de l&apos;offre. À température positive égale,
            la plus récente passe devant. Ce score est recalculé à chaque vote,
            puis régulièrement.
          </li>
          <li>
            <strong>« Nouveaux »</strong> : date de publication, de la plus récente
            à la plus ancienne.
          </li>
          <li>
            <strong>« Expire bientôt »</strong> : date d&apos;expiration la plus
            proche d&apos;abord, puis les offres sans date d&apos;expiration, par
            température.
          </li>
          <li>
            Dans tous les tris, les offres expirées sont grisées et placées en fin
            de liste.
          </li>
          <li>
            Si vous avez enregistré vos tailles, le filtre « Ma taille » masque les
            offres qui ne correspondent pas, sans changer l&apos;ordre des autres.
            Il se désactive en un clic.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Aucune mise en avant payante</h2>
        <p>
          <strong>
            Aucun marchand ni aucune marque ne peut payer pour modifier la
            température d&apos;une offre ou son ordre dans le fil communautaire.
          </strong>{" "}
          Si un contenu sponsorisé devait un jour être publié sur Saison, il serait
          identifié de manière explicite par une mention dédiée.
        </p>
      </section>

      <section>
        <h2>4. Prix de référence et calcul des réductions</h2>
        <p>
          Le pourcentage affiché est calculé automatiquement entre le prix
          promotionnel et le prix barré, relevés au moment de la publication. Le
          prix barré est :
        </p>
        <ul className="mt-2">
          <li>
            le <strong>prix le plus bas sur 30 jours</strong>, si l&apos;auteur de
            l&apos;offre l&apos;a renseigné ;
          </li>
          <li>
            sinon, le <strong>prix de référence annoncé par le marchand</strong>.
          </li>
        </ul>
        <p className="mt-3">
          La fiche de chaque offre précise lequel des deux est utilisé. Ces prix
          sont déclarés par les membres ou transmis par les marchands : vérifiez-les
          sur la boutique avant d&apos;acheter.
        </p>
      </section>
    </LegalPage>
  );
}
