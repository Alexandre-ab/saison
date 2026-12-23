import { NextResponse } from "next/server";
import { getCloudflareEnv } from "@/lib/cloudflare";

const WINDOW_MS = 60_000;

/** Repli hors Cloudflare : mêmes limites que `ratelimits` dans wrangler.jsonc. */
export const RATE_LIMITS = { RL_AUTH: 10, RL_WRITE: 30 } as const;

export type RateLimiter = keyof typeof RATE_LIMITS;

const windows = new Map<string, { count: number; resetAt: number }>();
let nextSweepAt = 0;

/** Fenêtre fixe d'une minute en mémoire (dev local et tests). */
export function checkMemoryRateLimit(key: string, limit: number, now = Date.now()): boolean {
  if (now >= nextSweepAt) {
    for (const [entryKey, entry] of windows) {
      if (entry.resetAt <= now) windows.delete(entryKey);
    }
    nextSweepAt = now + WINDOW_MS;
  }

  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  current.count += 1;
  return current.count <= limit;
}

/** IP du client, utilisée uniquement en mémoire vive : ne jamais l'enregistrer en base. */
export function getClientIp(request: Request): string | undefined {
  return (
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    undefined
  );
}

/** Regroupe les IPv6 par préfixe /64 : un même abonné dispose de toutes les adresses du sien. */
export function normalizeIpForRateLimit(ip: string): string {
  const mappedIpv4 = /^::ffff:(\d+(?:\.\d+){3})$/i.exec(ip)?.[1];
  if (mappedIpv4) return mappedIpv4;

  const ipv6Url = `http://[${ip}]`;
  if (!ip.includes(":") || !URL.canParse(ipv6Url)) return ip;

  // `URL` donne la forme canonique : minuscules, sans zéros inutiles, un seul « :: »
  const [head = "", tail] = new URL(ipv6Url).hostname.slice(1, -1).split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const tailGroups = tail ? tail.split(":") : [];
    while (groups.length + tailGroups.length < 8) groups.push("0");
    groups.push(...tailGroups);
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}

/** Clé éphémère : identifiant du membre s'il est connecté, IP sinon. */
export function getClientRateLimitKey(request: Request, scope: string, userId?: string): string {
  if (userId) return `${scope}:user:${userId}`;
  return `${scope}:ip:${normalizeIpForRateLimit(getClientIp(request) ?? "unknown")}`;
}

/** Vrai si la requête est autorisée. */
export async function checkRateLimit(limiter: RateLimiter, key: string): Promise<boolean> {
  const binding = (await getCloudflareEnv())?.[limiter];
  if (binding) {
    try {
      return (await binding.limit({ key })).success;
    } catch {
      // Binding indisponible : on garde au moins la limite de cette instance
    }
  }
  return checkMemoryRateLimit(`${limiter}:${key}`, RATE_LIMITS[limiter]);
}

/** Réponse 429 si la limite est dépassée, null sinon. */
export async function enforceRateLimit(limiter: RateLimiter, key: string): Promise<NextResponse | null> {
  if (await checkRateLimit(limiter, key)) return null;
  return NextResponse.json(
    { error: "Trop de tentatives. Réessaie dans une minute." },
    { status: 429, headers: { "Retry-After": String(WINDOW_MS / 1000) } }
  );
}
