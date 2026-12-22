import { NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import {
  getNewsletterSecret,
  newsletterUnsubscribeSchema,
  unsubscribe,
  verifyUnsubscribeToken,
} from "@/lib/newsletter";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = await enforceRateLimit("RL_AUTH", getClientRateLimitKey(request, "newsletter-unsubscribe"));
  if (limited) return limited;

  const parsed = newsletterUnsubscribeSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  try {
    const subscriberId = verifyUnsubscribeToken(parsed.data.token, await getNewsletterSecret());
    if (!subscriberId) {
      return NextResponse.json({ error: "Ce lien de désinscription n'est pas valide." }, { status: 400 });
    }
    await unsubscribe(await getPrisma(), subscriberId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Impossible de te désinscrire pour le moment. Réessaie dans un instant." },
      { status: 500 }
    );
  }
}
