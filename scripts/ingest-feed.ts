/**
 * Import de flux produit OFFICIELS (exports CSV / CSV.gz / JSON fournis par un réseau
 * d'affiliation ou un marchand partenaire) vers la file de validation /admin. Aucun scraping :
 * le script ne lit qu'un fichier local ou l'URL https:// d'un flux autorisé.
 *
 * Usage :
 *   INGEST_SECRET=... npm run feed:ingest -- <fichier.csv|.csv.gz|.json|https://…> [préfixe-id]
 *   INGEST_SECRET=... SAISON_URL=https://… npm run feed:ingest -- --all
 *     → synchronise toutes les sources actives enregistrées dans /admin
 */
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { parseFeedRecords } from "../src/lib/feed-csv";
import { isSafeFeedUrl } from "../src/lib/feed-source-schemas";
import { MIN_FEED_DISCOUNT_PERCENT, prepareFeedItems } from "../src/lib/ingest";

// Un lot = une requête D1 par offre et une image à copier : 10 respecte les deux plafonds du plan gratuit
const BATCH_SIZE = 10;
const MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024;
const MAX_DECOMPRESSED_BYTES = 512 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const DOWNLOAD_TIMEOUT_MS = 30_000;

type Totals = { created: number; skippedDuplicate: number; skippedLowDiscount: number };
type FeedSource = { id: string; name: string; url: string; minDiscount: number; active: boolean };

const secret = process.env.INGEST_SECRET ?? "";
const baseUrl = process.env.SAISON_URL ?? "http://localhost:3000";
const authHeaders = { "Content-Type": "application/json", Authorization: `Bearer ${secret}` };

/** Décompresse si le contenu commence par les octets magiques gzip (1f 8b) — ex. flux Awin `.csv.gz`. */
function decode(bytes: Buffer): string {
  const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return (isGzip ? gunzipSync(bytes, { maxOutputLength: MAX_DECOMPRESSED_BYTES }) : bytes).toString("utf8");
}

const looksJson = (path: string) => /\.json(\.gz)?(\?|$)/i.test(path);

async function readBoundedResponse(res: Response): Promise<Buffer> {
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_DOWNLOAD_BYTES) {
        await reader.cancel();
        throw new Error("Flux trop volumineux (> 100 Mo).");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}

async function fetchSafeFeed(initialUrl: string): Promise<Response> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isSafeFeedUrl(currentUrl)) {
      throw new Error("Seules les URL https:// publiques de flux officiels sont acceptées.");
    }
    const res = await fetch(currentUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      headers: { Accept: "application/json, text/csv, application/gzip, */*" },
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        throw new Error("Trop de redirections sur le flux.");
      }
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }
    return res;
  }
  throw new Error("Impossible de joindre le flux.");
}

async function loadSource(source: string): Promise<{ text: string; isJson: boolean }> {
  if (/^https?:\/\//i.test(source)) {
    const res = await fetchSafeFeed(source);
    if (!res.ok) throw new Error(`Flux indisponible (${res.status}).`);
    const text = decode(await readBoundedResponse(res));
    return { text, isJson: (res.headers.get("content-type") ?? "").includes("json") || looksJson(source) };
  }
  return { text: decode(await readFile(source)), isJson: looksJson(source) };
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(new URL(path, baseUrl), { ...init, headers: authHeaders });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} refusé (${res.status}) : ${body.error ?? "erreur inconnue"}`);
  return body;
}

async function ingest(source: string, idPrefix: string, minDiscount: number) {
  const { text, isJson } = await loadSource(source);
  const records = parseFeedRecords(text, isJson);
  const { items, skippedInvalid } = prepareFeedItems(records, idPrefix);

  const totals: Totals = { created: 0, skippedDuplicate: 0, skippedLowDiscount: 0 };
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const body = await api<Partial<Totals>>("/api/admin/ingest", {
      method: "POST",
      body: JSON.stringify({ items: items.slice(i, i + BATCH_SIZE), minDiscount }),
    });
    totals.created += body.created ?? 0;
    totals.skippedDuplicate += body.skippedDuplicate ?? 0;
    totals.skippedLowDiscount += body.skippedLowDiscount ?? 0;
  }

  const summary =
    `${totals.created} ajoutées · ${totals.skippedDuplicate} doublons · ` +
    `${totals.skippedLowDiscount} < ${minDiscount} % · ${skippedInvalid} invalides`;
  return { rows: records.length, summary };
}

async function syncAll() {
  const { sources } = await api<{ sources: FeedSource[] }>("/api/admin/feeds");
  const active = sources.filter((source) => source.active);
  if (active.length === 0) {
    console.log("Aucune source active à synchroniser.");
    return;
  }

  let failures = 0;
  for (const source of active) {
    let summary: string;
    try {
      const result = await ingest(source.url, "feed", source.minDiscount);
      summary = result.summary;
      console.log(`✔ ${source.name} — ${result.rows} lignes · ${summary}`);
    } catch (error) {
      failures++;
      summary = `Échec : ${error instanceof Error ? error.message : String(error)}`.slice(0, 200);
      console.error(`✘ ${source.name} — ${summary}`);
    }
    await api(`/api/admin/feeds/${encodeURIComponent(source.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ lastSyncedAt: new Date().toISOString(), lastSummary: summary }),
    }).catch((error: unknown) => console.error(`  Compte rendu non enregistré : ${String(error)}`));
  }

  if (failures > 0) throw new Error(`${failures} source(s) en échec sur ${active.length}.`);
}

async function main() {
  const [source, idPrefix = "feed"] = process.argv.slice(2);
  if (!source) {
    console.error("Usage : npm run feed:ingest -- <fichier.csv|.csv.gz|.json|https://…> [préfixe-id] | --all");
    process.exit(1);
  }
  if (!secret) {
    console.error("INGEST_SECRET manquant dans l'environnement.");
    process.exit(1);
  }

  if (source === "--all") return syncAll();

  const { rows, summary } = await ingest(source, idPrefix, MIN_FEED_DISCOUNT_PERCENT);
  console.log(`Lignes lues : ${rows} · ${summary}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
