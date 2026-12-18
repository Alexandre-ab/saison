import { z } from "zod";
import { MIN_FEED_DISCOUNT_PERCENT, feedMinDiscountSchema } from "@/lib/ingest";

export const FEED_NETWORKS = ["awin", "impact", "effiliation", "custom"] as const;
export type FeedNetwork = (typeof FEED_NETWORKS)[number];

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa"];

function isPrivateIPv4(host: string): boolean {
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts as [number, number, number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

/**
 * URL de flux officielle acceptable : `https://` uniquement, sans identifiants intégrés,
 * ni hôte local / IP privée / IPv6 littérale (protection SSRF basique).
 */
export function isSafeFeedUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  // Le parseur WHATWG normalise déjà « 2130706433 », « 0x7f.1 »… en IPv4 décimale
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") || host.startsWith("[")) return false;
  if (BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return false;
  return !isPrivateIPv4(host);
}

const feedUrl = z
  .string()
  .trim()
  .max(1000, "URL trop longue.")
  .refine(isSafeFeedUrl, "URL de flux https:// publique requise (pas de localhost ni d'IP privée).");

export const feedSourceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Le nom doit contenir au moins 2 caractères.")
    .max(80, "Le nom ne doit pas dépasser 80 caractères."),
  url: feedUrl,
  network: z.enum(FEED_NETWORKS, { message: "Réseau de flux inconnu." }),
  minDiscount: feedMinDiscountSchema.default(MIN_FEED_DISCOUNT_PERCENT),
  active: z.boolean().default(true),
});

/** Modifications réservées à l'admin (session). */
export const feedSourcePatchSchema = z
  .strictObject({
    active: z.boolean({ message: "Le statut actif doit être un booléen." }).optional(),
    minDiscount: feedMinDiscountSchema.optional(),
  })
  .refine((data) => data.active !== undefined || data.minDiscount !== undefined, "Aucune modification fournie.");

/** Compte rendu de synchronisation envoyé par le script (Bearer INGEST_SECRET). */
export const feedSourceSyncSchema = z.strictObject({
  lastSyncedAt: z.iso.datetime({ message: "Date de synchronisation invalide." }).transform((v) => new Date(v)),
  lastSummary: z.string().trim().min(1, "Résumé requis.").max(200, "Résumé trop long."),
});

export type FeedSourceInput = z.infer<typeof feedSourceSchema>;
