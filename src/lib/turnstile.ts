import { getCloudflareEnv } from "@/lib/cloudflare";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 5_000;
const MAX_TOKEN_LENGTH = 2048;

export const TURNSTILE_ERROR = "Vérification anti-robot échouée. Réessaie.";

export type TurnstileResult = { ok: true; skipped?: true } | { ok: false };

/** Vérifie un jeton Turnstile. Ignoré sans clé secrète ; refusé à la moindre erreur sinon. */
export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string
): Promise<TurnstileResult> {
  const env = await getCloudflareEnv();
  const secret = env?.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { ok: true, skipped: true };
  if (!token || token.length > MAX_TOKEN_LENGTH) return { ok: false };

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);

  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const outcome = (await res.json()) as { success?: unknown } | null;
    return { ok: outcome?.success === true };
  } catch {
    return { ok: false };
  }
}
