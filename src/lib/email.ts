import { getCloudflareEnv } from "@/lib/cloudflare";

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 8_000;
const DEFAULT_FROM = "Saison <onboarding@resend.dev>";

export interface TransactionalEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export type EmailResult = { ok: true; skipped?: true } | { ok: false; error: string };

/** Envoie un e-mail via l'API REST de Resend. Ignoré sans `RESEND_API_KEY` ; ne lève jamais d'erreur. */
export async function sendTransactionalEmail({
  to,
  subject,
  html,
  text,
}: TransactionalEmail): Promise<EmailResult> {
  const env = await getCloudflareEnv();
  const apiKey = env?.RESEND_API_KEY || process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "development") console.info("[email] skipped");
    return { ok: true, skipped: true };
  }

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        // Exigé par Resend (403 sinon), et `fetch` n'en ajoute pas sur Cloudflare Workers
        "User-Agent": "transactional-email/1.0",
      },
      body: JSON.stringify({
        from: env?.EMAIL_FROM || process.env.EMAIL_FROM || DEFAULT_FROM,
        to: [to],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok ? { ok: true } : failure(`Resend a répondu ${res.status}`);
  } catch (err) {
    return failure(`Resend injoignable (${err instanceof Error ? err.name : "erreur inconnue"})`);
  }
}

/** Journalise la cause sans adresse, lien ni clé. */
function failure(error: string): EmailResult {
  console.error(`[email] ${error}`);
  return { ok: false, error };
}

const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]!);
}

interface LinkEmailContent {
  name: string;
  title: string;
  intro: string;
  action: string;
  url: string;
  footer: string;
}

/** Message avec un seul bouton. Styles en ligne : les messageries ignorent les feuilles de style. */
function renderLinkEmail({ name, title, intro, action, url, footer }: LinkEmailContent) {
  const safeUrl = escapeHtml(url);
  const html = `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:32px 16px;background:#F6F1EA;color:#1E1A16;font-family:'Helvetica Neue',Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:480px;margin:0 auto;padding:32px 24px;background:#FFFDF9;border:1px solid #E5DDD1;border-radius:16px">
<p style="margin:0 0 24px;font-weight:700">Saison</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${escapeHtml(title)}</h1>
<p style="margin:0 0 24px">Bonjour ${escapeHtml(name)},<br>${escapeHtml(intro)}</p>
<p style="margin:0 0 24px"><a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background:#1E1A16;color:#FFFDF9;border-radius:999px;text-decoration:none;font-weight:600">${escapeHtml(action)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:#6F655A">Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur :<br><a href="${safeUrl}" style="color:#6F655A;word-break:break-all">${safeUrl}</a></p>
<p style="margin:0;font-size:13px;color:#6F655A">${escapeHtml(footer)}</p>
</div>
</body>
</html>`;
  const text = `Bonjour ${name},\n\n${intro}\n\n${action} :\n${url}\n\n${footer}\n\nSaison`;
  return { html, text };
}

export function sendVerificationEmail({
  to,
  name,
  verifyUrl,
}: {
  to: string;
  name: string;
  verifyUrl: string;
}): Promise<EmailResult> {
  return sendTransactionalEmail({
    to,
    subject: "Confirme ton adresse e-mail — Saison",
    ...renderLinkEmail({
      name,
      title: "Confirme ton adresse e-mail",
      intro: "Un compte Saison vient d'être associé à cette adresse. Confirme qu'elle t'appartient.",
      action: "Confirmer mon adresse e-mail",
      url: verifyUrl,
      footer:
        "Ce lien est valable 1 heure et ne sert qu'une fois. Si tu n'as pas créé de compte, ignore ce message.",
    }),
  });
}

export function sendPasswordResetEmail({
  to,
  name,
  resetUrl,
}: {
  to: string;
  name: string;
  resetUrl: string;
}): Promise<EmailResult> {
  return sendTransactionalEmail({
    to,
    subject: "Réinitialise ton mot de passe — Saison",
    ...renderLinkEmail({
      name,
      title: "Réinitialise ton mot de passe",
      intro: "Tu as demandé à changer le mot de passe de ton compte Saison.",
      action: "Choisir un nouveau mot de passe",
      url: resetUrl,
      footer:
        "Ce lien est valable 1 heure et ne sert qu'une fois. Si tu n'es pas à l'origine de cette demande, ignore ce message : ton mot de passe reste inchangé.",
    }),
  });
}
