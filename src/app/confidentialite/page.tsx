import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Confidentialité & Cookies — Saison",
  description: "Politique de protection des données personnelles et cookies de Saison.",
};

export default function ConfidentialitePage() {
  return (
    <LegalPage
      title="Confidentialité & Cookies"
      subtitle="Saison collecte le strict minimum pour faire fonctionner votre compte et ne dépose aucun cookie publicitaire tiers."
      updatedAt="18 décembre 2026"
    >
      <section>
        <h2>1. Données collectées</h2>
        <ul>
          <li>
            <strong>Compte membre</strong> : pseudo, adresse e-mail et mot de
            passe haché (algorithme <code>scrypt</code> avec sel unique — jamais
            stocké en clair).
          </li>
          <li>
            <strong>Activité communautaire</strong> : bons plans publiés, votes,
            commentaires et favoris.
          </li>
          <li>
            <strong>Mesure des clics sortants</strong> : compteur anonyme par
            offre et par boutique (date et origine du clic uniquement, sans
            adresse IP ni identifiant personnel).
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Cookies</h2>
        <p>
          Saison utilise uniquement un <strong>cookie technique de session</strong>{" "}
          (Auth.js) strictement nécessaire à la connexion de votre compte, ainsi
          que le stockage local du navigateur pour mémoriser votre préférence de
          thème clair ou sombre. Aucun traceur publicitaire tiers n&apos;est
          chargé sur Saison ; les cookies d&apos;affiliation éventuels ne sont
          déposés qu&apos;après redirection sur le domaine du réseau ou du
          marchand.
        </p>
      </section>

      <section>
        <h2>3. Conservation & vos droits (RGPD)</h2>
        <p>
          Vos données de compte sont conservées tant que votre compte reste
          actif. Conformément au RGPD, vous disposez d&apos;un droit
          d&apos;accès, de rectification, de portabilité et de suppression de
          vos données en écrivant au contact indiqué dans les mentions légales.
        </p>
      </section>
    </LegalPage>
  );
}
