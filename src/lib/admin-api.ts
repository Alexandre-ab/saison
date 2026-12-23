import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getCloudflareEnv } from "@/lib/cloudflare";
import { verifyIngestBearerToken } from "@/lib/ingest-auth";

/** Retourne une réponse d'erreur 401/403, ou null si l'utilisateur est admin. */
export async function adminGuard(): Promise<NextResponse | null> {
  if (await getAdminUser()) return null;
  return (await getCurrentUser())
    ? NextResponse.json({ error: "Accès réservé aux administrateurs." }, { status: 403 })
    : NextResponse.json({ error: "Non autorisé." }, { status: 401 });
}

const MAX_JSON_BYTES = 256 * 1024;

/** Corps JSON, ou `null` s'il est illisible ou dépasse `maxBytes` (contrôlé aussi pendant la lecture). */
export async function readJson(request: Request, maxBytes = MAX_JSON_BYTES): Promise<unknown> {
  if (!request.body || Number(request.headers.get("content-length")) > maxBytes) return null;

  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  }
}

/** Vrai si la requête porte `Authorization: Bearer <INGEST_SECRET>` (script / GitHub Action). */
export async function hasIngestBearer(request: Request): Promise<boolean> {
  const env = await getCloudflareEnv();
  return verifyIngestBearerToken(
    request.headers.get("authorization"),
    env?.INGEST_SECRET ?? process.env.INGEST_SECRET
  );
}

/** Réponse 400 avec le premier message d'erreur Zod. */
export function invalidResponse(issues: { message: string }[]): NextResponse {
  return NextResponse.json({ error: issues[0]?.message ?? "Données invalides." }, { status: 400 });
}
