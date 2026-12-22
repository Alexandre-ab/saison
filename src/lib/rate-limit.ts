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

/** Clé éphémère : identifiant du membre s'il est connecté, IP sinon. */
export function getClientRateLimitKey(request: Request, scope: string, userId?: string): string {
  return userId ? `${scope}:user:${userId}` : `${scope}:ip:${getClientIp(request) ?? "unknown"}`;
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
