import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LEGAL_INFO } from "@/lib/legal-info";

export const metadata: Metadata = {
  title: "Confidentialité & Cookies — Saison",
  description: "Politique de protection des données personnelles et cookies de Saison.",
};

/** Même condition que `TurnstileWidget` : sans clé de site, rien n'est chargé. */
const isTurnstileEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

export default function ConfidentialitePage() {
  const contactEmail = LEGAL_INFO.contactEmail.trim();

  return (
    <LegalPage
      title="Confidentialité & Cookies"
      subtitle="Saison collecte le strict minimum pour faire fonctionner votre compte et ne dépose aucun cookie publicitaire tiers."
      updatedAt="23 décembre 2026"
    >
      <section>
        <h2>1. Données collectées</h2>
        <ul>
          <li>
            <strong>Compte membre</strong> : pseudo, adresse e-mail et mot de
            passe haché (algorithme <code>scrypt</code> avec sel unique — jamais
            stocké en clair), ainsi que vos tailles et vos alertes si vous en
            enregistrez.
          </li>
          <li>
            <strong>Activité communautaire</strong> : bons plans publiés, votes,
            commentaires, favoris et signalements.
          </li>
          <li>
            <strong>Mesure des clics sortants</strong> : compteur anonyme par
            offre et par boutique (date et origine du clic uniquement, sans
            adresse IP ni identifiant personnel).
          </li>
          <li>
            <strong>E-mails de service</strong> : pour confirmer votre adresse,
            changer votre mot de passe ou vous envoyer les alertes que vous avez
            créées, votre pseudo et votre adresse e-mail sont
            transmis à notre prestataire d&apos;envoi, Resend.
          </li>
          <li>
            <strong>Newsletter</strong> (avec ou sans compte) : votre adresse
            e-mail, l&apos;état de votre inscription et la date du dernier envoi.
            La newsletter n&apos;est envoyée, via Resend, qu&apos;après
            confirmation de votre adresse par e-mail. Chaque envoi contient un
            lien de désinscription ; votre adresse est ensuite conservée comme
            désinscrite, et effacée sur simple demande.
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
        {isTurnstileEnabled && (
          <p className="mt-3">
            <strong>Vérification anti-robot</strong> : l&apos;inscription, la
            demande de nouveau mot de passe, la publication d&apos;une offre et le
            formulaire de newsletter (dès que vous l&apos;utilisez) chargent
            Cloudflare Turnstile. Cloudflare
            reçoit alors votre adresse IP et des données techniques de votre
            navigateur, uniquement pour bloquer les robots (
            <a
              href="https://www.cloudflare.com/turnstile-privacy-policy/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              politique de confidentialité de Turnstile
            </a>
            ).
          </p>
        )}
      </section>

      <section>
        <h2>3. Conservation & vos droits (RGPD)</h2>
        <p>
          Vos données de compte sont conservées tant que votre compte reste
          actif. Conformément au RGPD, vous disposez d&apos;un droit
          d&apos;accès, de rectification, de portabilité et de suppression de
          vos données en écrivant{" "}
          {contactEmail ? (
            <>
              à{" "}
              <a href={`mailto:${contactEmail}`} className="break-all underline underline-offset-2">
                {contactEmail}
              </a>
            </>
          ) : (
            <>
              au contact indiqué dans les{" "}
              <Link href="/mentions-legales" className="underline underline-offset-2">
                mentions légales
              </Link>
            </>
          )}
          .
        </p>
      </section>
    </LegalPage>
  );
}
