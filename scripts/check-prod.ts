/**
 * Vérifie en lecture seule qu'un déploiement répond correctement : accueil, API admin, redirection.
 *
 * Usage :
 *   SAISON_URL=https://… INGEST_SECRET=... npm run check:prod -- [dealId] [--url=https://…]
 *
 * Priorité de l'URL : `--url`, puis SAISON_URL, puis http://localhost:3000.
 * Sans dealId (argument ou CHECK_DEAL_ID), la première offre de `GET /api/deals` est utilisée.
 * À préférer après un déploiement : `GET /` répond 200 même si la requête SQL du fil échoue
 * (`loading.tsx` envoie le statut avant l'erreur), alors que `GET /api/deals` répond 500.
 * Code de sortie : 0 si tout est OK, 1 sinon.
 */
import { existsSync } from "node:fs";
import {
  ADMIN_FEEDS_CHECK,
  evaluateAdminFeedsCheck,
  evaluateGoCheck,
  evaluateHomeCheck,
  extractFirstDealId,
  formatCheckLine,
  GO_CHECK,
  HOME_CHECK,
  normalizeBaseUrl,
  type CheckResult,
} from "../src/lib/check-prod";

const TIMEOUT_MS = 10_000;
// « bot » : `/go/[id]` ne compte pas ce passage comme un clic sortant (voir isLikelyBot)
const USER_AGENT = "saison-check-prod-bot/1.0";

// N'écrase pas les variables déjà définies dans l'environnement
if (existsSync(".env")) process.loadEnvFile(".env");

const secret = process.env.INGEST_SECRET?.trim() ?? "";

function parseArgs(args: string[]) {
  let url = process.env.SAISON_URL || "http://localhost:3000";
  let dealId = process.env.CHECK_DEAL_ID?.trim() ?? "";
  for (const arg of args) {
    if (arg.startsWith("--url=")) url = arg.slice("--url=".length);
    else if (arg.startsWith("-")) throw new Error(`Option inconnue : ${arg}`);
    else dealId = arg;
  }
  return { baseUrl: normalizeBaseUrl(url), dealId };
}

/** Requête sans suivi des redirections, corps compris dans le délai de 10 s. */
async function get(url: string, headers: Record<string, string> = {}) {
  const res = await fetch(url, {
    redirect: "manual",
    headers: { "User-Agent": USER_AGENT, ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return { status: res.status, headers: res.headers, body: await res.text() };
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (error.name === "TimeoutError") return `délai de ${TIMEOUT_MS / 1000} s dépassé`;
  const cause = error.cause instanceof Error ? error.cause : null;
  const code = cause && "code" in cause ? String(cause.code) : cause?.message;
  const message = code ? `${error.message} (${code})` : error.message;
  // Un en-tête invalide est recopié dans le message d'erreur : ne jamais afficher le secret
  return secret ? message.replaceAll(secret, "***") : message;
}

async function run(name: string, check: () => Promise<CheckResult>): Promise<boolean> {
  const result = await check().catch(
    (error: unknown): CheckResult => ({ name, ok: false, detail: describeError(error) })
  );
  console.log(formatCheckLine(result));
  return result.ok;
}

async function findDealId(baseUrl: string): Promise<string> {
  const { status, body } = await get(`${baseUrl}/api/deals`);
  if (status !== 200) throw new Error(`GET /api/deals : statut ${status} au lieu de 200`);
  let payload: unknown = null;
  try {
    payload = JSON.parse(body);
  } catch {
    throw new Error("GET /api/deals : réponse JSON invalide");
  }
  const id = extractFirstDealId(payload);
  if (!id) throw new Error("GET /api/deals : aucune offre publiée à tester");
  return id;
}

async function main() {
  const { baseUrl, dealId } = parseArgs(process.argv.slice(2));
  console.log(`Vérification de ${baseUrl}`);

  const results = [
    await run(HOME_CHECK, async () => {
      const { status, headers } = await get(`${baseUrl}/`);
      return evaluateHomeCheck(status, headers.get("content-type"));
    }),
    await run(ADMIN_FEEDS_CHECK, async () => {
      if (!secret) throw new Error("INGEST_SECRET manquant");
      const { status } = await get(`${baseUrl}/api/admin/feeds`, { Authorization: `Bearer ${secret}` });
      return evaluateAdminFeedsCheck(status);
    }),
    await run(GO_CHECK, async () => {
      const id = dealId || (await findDealId(baseUrl));
      const { status, headers } = await get(`${baseUrl}/go/${encodeURIComponent(id)}`);
      return evaluateGoCheck(
        status,
        headers.get("location"),
        headers.get("referrer-policy"),
        headers.get("cache-control")
      );
    }),
  ];

  const failures = results.filter((ok) => !ok).length;
  console.log(failures === 0 ? "Tout est OK." : `${failures} contrôle(s) en échec sur ${results.length}.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((error: unknown) => {
  console.error(describeError(error));
  process.exitCode = 1;
});
