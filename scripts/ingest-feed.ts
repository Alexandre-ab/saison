/**
 * Import d'un flux produit OFFICIEL (export CSV/JSON fourni par un réseau d'affiliation
 * ou un marchand partenaire) vers la file de validation /admin. Aucun scraping :
 * le script ne lit qu'un fichier local ou l'URL https:// d'un flux autorisé.
 *
 * Usage : INGEST_SECRET=... npm run feed:ingest -- <fichier.csv|fichier.json|https://…> [préfixe-id]
 */
import { readFile } from "node:fs/promises";
import { parseCsv } from "../src/lib/feed-csv";
import { ingestItemSchema, normalizeFeedRow } from "../src/lib/ingest";

const BATCH_SIZE = 50;

async function loadSource(source: string): Promise<{ text: string; isJson: boolean }> {
  if (/^https?:\/\//i.test(source)) {
    if (!source.startsWith("https://")) throw new Error("Seules les URL https:// de flux officiels sont acceptées.");
    const res = await fetch(source, { headers: { Accept: "application/json, text/csv" } });
    if (!res.ok) throw new Error(`Flux indisponible (${res.status}).`);
    const type = res.headers.get("content-type") ?? "";
    const text = await res.text();
    return { text, isJson: type.includes("json") || /\.json(\?|$)/i.test(source) };
  }
  return { text: await readFile(source, "utf8"), isJson: /\.json$/i.test(source) };
}

function toRecords(text: string, isJson: boolean): Record<string, unknown>[] {
  if (!isJson) return parseCsv(text);
  const data: unknown = JSON.parse(text);
  const list = Array.isArray(data) ? data : (data as { items?: unknown }).items;
  if (!Array.isArray(list)) throw new Error("JSON attendu : un tableau ou { items: [...] }.");
  return list.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null);
}

async function main() {
  const [source, idPrefix = "feed"] = process.argv.slice(2);
  if (!source) {
    console.error("Usage : npm run feed:ingest -- <fichier.csv|fichier.json|https://…> [préfixe-id]");
    process.exit(1);
  }

  const secret = process.env.INGEST_SECRET;
  if (!secret) {
    console.error("INGEST_SECRET manquant dans l'environnement.");
    process.exit(1);
  }
  const endpoint = new URL("/api/admin/ingest", process.env.SAISON_URL ?? "http://localhost:3000");

  const { text, isJson } = await loadSource(source);
  const records = toRecords(text, isJson);

  // Normalisation + validation locale : une ligne invalide ne bloque pas tout le lot
  const items = records
    .map((record) => normalizeFeedRow(record, idPrefix))
    .filter((row): row is Record<string, unknown> => row !== null && ingestItemSchema.safeParse(row).success);
  const skippedInvalid = records.length - items.length;

  const totals = { created: 0, skippedDuplicate: 0, skippedLowDiscount: 0 };
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ items: items.slice(i, i + BATCH_SIZE) }),
    });
    const body = (await res.json().catch(() => ({}))) as Partial<typeof totals> & { error?: string };
    if (!res.ok) throw new Error(`Lot ${i / BATCH_SIZE + 1} refusé (${res.status}) : ${body.error ?? "erreur inconnue"}`);
    totals.created += body.created ?? 0;
    totals.skippedDuplicate += body.skippedDuplicate ?? 0;
    totals.skippedLowDiscount += body.skippedLowDiscount ?? 0;
  }

  console.log(
    `Lignes lues : ${records.length} · en attente de validation : ${totals.created} · ` +
      `doublons : ${totals.skippedDuplicate} · remise < 25 % : ${totals.skippedLowDiscount} · invalides : ${skippedInvalid}`
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
