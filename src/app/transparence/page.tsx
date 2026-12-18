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
      updatedAt="18 décembre 2026"
    >
      <section>
        <h2>1. Liens affiliés (sans surcoût pour vous)</h2>
        <p>
          Lorsque vous cliquez sur <strong>« Voir le deal »</strong>, Saison peut
          vous rediriger via un lien affilié (réseaux partenaires tels que Awin,
          Skimlinks, Impact ou programmes marchands directs). Si vous effectuez
          un achat sur la boutique, le marchand peut reverser une commission à
          Saison. Le prix que vous payez reste strictement identique.
        </p>
      </section>

      <section>
        <h2>2. Indépendance totale du classement et des votes</h2>
        <p>
          <strong>
            Aucun marchand ni aucune marque ne peut payer pour modifier la
            température d&apos;une offre ou son ordre dans le fil communautaire.
          </strong>
        </p>
        <ul>
          <li>
            <strong>Ressenti communautaire (médaillon)</strong> : reflète
            uniquement les votes Chaud et Froid des membres inscrits (1 compte =
            1 vote par offre, modifiable ou annulable).
          </li>
          <li>
            <strong>Tri « Tendances »</strong> : combine le score de votes et la
            fraîcheur de publication afin que les nouvelles pépites puissent
            remonter.
          </li>
          <li>
            <strong>Tri « Nouveaux » et « Expire bientôt »</strong> : classement
            chronologique strict. Les offres expirées sont toujours placées en
            fin de liste et grisées.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Calcul des réductions et offres sponsorisées</h2>
        <p>
          Les pourcentages de réduction affichés sont calculés automatiquement à
          partir du prix initial et du prix promotionnel constatés sur la
          boutique marchande au moment de la publication. Si un contenu
          sponsorisé ou un partenariat exclusif est publié sur Saison, il est
          toujours identifié de manière explicite par une mention dédiée.
        </p>
      </section>
    </LegalPage>
  );
}
