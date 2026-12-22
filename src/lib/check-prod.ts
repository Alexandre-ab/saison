/** Logique pure de `scripts/check-prod.ts` : aucune requête réseau ici. */

export type CheckResult = { name: string; ok: boolean; detail: string };

export const HOME_CHECK = "GET /";
export const ADMIN_FEEDS_CHECK = "GET /api/admin/feeds";
export const GO_CHECK = "GET /go/<id>";

const DEAL_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Valide une URL `http(s)://` et retire le `/` final. Lève une erreur si elle est invalide. */
export function normalizeBaseUrl(raw: string): string {
  const value = raw.trim();
  if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) {
    throw new Error(`URL invalide : « ${value} » (http:// ou https:// attendu).`);
  }
  const url = new URL(value);
  return (url.origin + url.pathname).replace(/\/+$/, "");
}

/** Vrai si l'en-tête (liste séparée par des virgules) contient exactement cette valeur. */
function hasToken(header: string | null, token: string): boolean {
  return (header ?? "").split(",").some((part) => part.trim().toLowerCase() === token);
}

export function evaluateHomeCheck(status: number, contentType: string | null): CheckResult {
  const problems: string[] = [];
  if (status !== 200) problems.push(`statut ${status} au lieu de 200`);
  if (!/^\s*text\/html\s*(;|$)/i.test(contentType ?? "")) {
    problems.push(`Content-Type « ${contentType ?? "absent"} » au lieu de text/html`);
  }
  return toResult(HOME_CHECK, problems, "200, text/html");
}

export function evaluateAdminFeedsCheck(status: number): CheckResult {
  const problems: string[] = [];
  if (status === 401 || status === 403) {
    problems.push(`statut ${status} : INGEST_SECRET refusé (différent du secret du serveur ?)`);
  } else if (status !== 200) {
    problems.push(`statut ${status} au lieu de 200`);
  }
  return toResult(ADMIN_FEEDS_CHECK, problems, "200, INGEST_SECRET accepté");
}

export function evaluateGoCheck(
  status: number,
  location: string | null,
  referrerPolicy: string | null,
  cacheControl: string | null
): CheckResult {
  const problems: string[] = [];
  const validLocation = location !== null && /^https?:\/\//i.test(location) && URL.canParse(location);
  if (status !== 302) problems.push(`statut ${status} au lieu de 302`);
  if (!validLocation) problems.push("Location absente ou non http(s)");
  // Valeur entière : `no-referrer-when-downgrade` transmettrait l'adresse de la page
  if (!hasToken(referrerPolicy, "no-referrer")) problems.push("Referrer-Policy sans no-referrer");
  if (!hasToken(cacheControl, "no-store")) problems.push("Cache-Control sans no-store");
  return toResult(GO_CHECK, problems, validLocation ? `302 vers ${new URL(location).hostname}` : "");
}

/** Premier `id` valide de la réponse `GET /api/deals` (`{ deals: [{ id }, …] }`), sinon `null`. */
export function extractFirstDealId(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null || !("deals" in payload)) return null;
  if (!Array.isArray(payload.deals)) return null;
  for (const deal of payload.deals as unknown[]) {
    if (typeof deal !== "object" || deal === null || !("id" in deal)) continue;
    if (typeof deal.id === "string" && DEAL_ID_RE.test(deal.id)) return deal.id;
  }
  return null;
}

export function formatCheckLine({ name, ok, detail }: CheckResult): string {
  return `${ok ? "[OK]" : "[KO]"} ${name}${detail ? ` — ${detail}` : ""}`;
}

function toResult(name: string, problems: string[], success: string): CheckResult {
  return { name, ok: problems.length === 0, detail: problems.length > 0 ? problems.join(" ; ") : success };
}
