import { createHash } from "node:crypto";
import { getSafeExternalUrl } from "@/lib/deals";

export type AffiliateNetwork = "awin" | "skimlinks" | "utm" | "custom";

export interface AffiliateProgramConfig {
  id: string;
  domain: string;
  network: string;
  merchantId: string | null;
  publisherId: string | null;
  templateUrl: string | null;
  active: boolean;
}

const STRIPPED_PARAMS = new Set([
  "ref",
  "tag",
  "awc",
  "affid",
  "aff_id",
  "affiliate",
  "clickref",
  "irclickid",
  "gclid",
  "fbclid",
  "mc_cid",
  "mc_eid",
  "cjevent",
  "ranmid",
  "raneaid",
  "ransiteid",
]);

const BOT_UA_RE =
  /bot|crawler|spider|slurp|headless|preview|facebookexternalhit|whatsapp|telegrambot|discordbot|curl\/|wget\/|python-requests|go-http-client/i;

export function normalizeDomain(rawHost: string): string {
  return rawHost
    .trim()
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/\.$/, "");
}

export function domainMatches(hostname: string, programDomain: string): boolean {
  const host = normalizeDomain(hostname);
  const target = normalizeDomain(programDomain);
  if (!host || !target) return false;
  return host === target || host.endsWith(`.${target}`);
}

export function findMatchingProgram<T extends AffiliateProgramConfig>(
  hostname: string,
  programs: T[]
): T | null {
  const activeMatches = programs.filter(
    (program) => program.active && domainMatches(hostname, program.domain)
  );
  if (activeMatches.length === 0) return null;

  // Privilégie le domaine le plus spécifique (ex. shop.marque.fr avant marque.fr)
  activeMatches.sort(
    (a, b) => normalizeDomain(b.domain).length - normalizeDomain(a.domain).length
  );
  return activeMatches[0] ?? null;
}

export function stripThirdPartyTracking(rawUrl: string): string | null {
  const safe = getSafeExternalUrl(rawUrl);
  if (!safe) return null;

  const url = new URL(safe);
  for (const key of Array.from(url.searchParams.keys())) {
    const lower = key.toLowerCase();
    if (lower.startsWith("utm_") || STRIPPED_PARAMS.has(lower)) {
      url.searchParams.delete(key);
    }
  }
  return url.toString();
}

/** Empreinte SHA-256 de l'URL nettoyée : une URL longue se compare ainsi par égalité, sans `LIKE`. */
export function computeShopUrlKey(rawUrl: string): string | null {
  const cleanUrl = stripThirdPartyTracking(rawUrl);
  return cleanUrl && createHash("sha256").update(cleanUrl).digest("hex");
}

function wrapSkimlinks(
  cleanUrl: string,
  publisherId: string,
  dealId: string
): string {
  const out = new URL("https://go.skimresources.com/");
  out.searchParams.set("id", publisherId);
  out.searchParams.set("xcust", `saison_${dealId}`);
  out.searchParams.set("url", cleanUrl);
  return out.toString();
}

export function buildAffiliateUrl({
  shopUrl,
  dealId,
  program,
  defaultAwinPublisherId,
  fallbackSkimlinksId,
}: {
  shopUrl: string;
  dealId: string;
  program: AffiliateProgramConfig | null;
  defaultAwinPublisherId?: string;
  fallbackSkimlinksId?: string;
}): string | null {
  const cleanUrl = stripThirdPartyTracking(shopUrl);
  if (!cleanUrl) return null;

  const parsedClean = new URL(cleanUrl);

  if (program && program.active && domainMatches(parsedClean.hostname, program.domain)) {
    if (program.network === "awin") {
      const publisherId = program.publisherId || defaultAwinPublisherId;
      if (program.merchantId && publisherId) {
        const out = new URL("https://www.awin1.com/cread.php");
        out.searchParams.set("awinmid", program.merchantId);
        out.searchParams.set("awinaffid", publisherId);
        out.searchParams.set("clickref", `saison_${dealId}`);
        out.searchParams.set("ued", cleanUrl);
        return out.toString();
      }
    }

    if (program.network === "skimlinks") {
      const publisherId = program.publisherId || fallbackSkimlinksId;
      if (publisherId) {
        return wrapSkimlinks(cleanUrl, publisherId, dealId);
      }
    }

    if (program.network === "utm") {
      parsedClean.searchParams.set("utm_source", "saison");
      parsedClean.searchParams.set("utm_medium", "affiliate");
      parsedClean.searchParams.set("utm_campaign", dealId);
      return parsedClean.toString();
    }

    if (program.network === "custom" && program.templateUrl) {
      const replaced = program.templateUrl
        .replaceAll("{encodedUrl}", encodeURIComponent(cleanUrl))
        .replaceAll("{dealId}", encodeURIComponent(dealId))
        .replaceAll("{merchantId}", encodeURIComponent(program.merchantId ?? ""))
        .replaceAll("{publisherId}", encodeURIComponent(program.publisherId ?? ""));

      try {
        const candidate = new URL(replaced);
        if (candidate.protocol === "https:") {
          return candidate.toString();
        }
      } catch {
        // Repli sur l'URL marchande nettoyée
      }
    }
  }

  if (fallbackSkimlinksId) {
    return wrapSkimlinks(cleanUrl, fallbackSkimlinksId, dealId);
  }

  return cleanUrl;
}

export function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return BOT_UA_RE.test(userAgent);
}

export const CLICK_SOURCES = [
  "detail",
  "mobile-cta",
  "feed-grid",
  "feed-list",
  "social",
] as const;

export type ClickSource = (typeof CLICK_SOURCES)[number];

export function parseClickSource(
  raw: string | null | undefined
): ClickSource {
  return CLICK_SOURCES.find((source) => source === raw) ?? "detail";
}
