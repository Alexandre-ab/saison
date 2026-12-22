import { after, NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import {
  getNewsletterSecret,
  NEWSLETTER_NEUTRAL_MESSAGE,
  newsletterSubscribeSchema,
  requestSubscription,
} from "@/lib/newsletter";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientIp, getClientRateLimitKey } from "@/lib/rate-limit";
import { getSiteBaseUrl } from "@/lib/seo";
import { TURNSTILE_ERROR, verifyTurnstileToken } from "@/lib/turnstile";

export async function POST(request: Request) {
  const ipLimited = await enforceRateLimit("RL_AUTH", getClientRateLimitKey(request, "newsletter"));
  if (ipLimited) return ipLimited;

  const parsed = newsletterSubscribeSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  const { email, turnstileToken } = parsed.data;
  const turnstile = await verifyTurnstileToken(turnstileToken, getClientIp(request));
  if (!turnstile.ok) {
    return NextResponse.json({ error: TURNSTILE_ERROR }, { status: 400 });
  }

  const emailLimited = await enforceRateLimit("RL_AUTH", `newsletter:email:${email}`);
  if (emailLimited) return emailLimited;

  const [prisma, baseUrl] = await Promise.all([getPrisma(), getSiteBaseUrl()]);
  // Tout se passe après la réponse : ni son contenu ni sa durée ne révèlent si l'adresse est inscrite
  after(async () => {
    try {
      await requestSubscription(prisma, email, baseUrl, await getNewsletterSecret());
    } catch (err) {
      console.error(`[newsletter] Inscription impossible (${err instanceof Error ? err.name : "erreur inconnue"})`);
    }
  });

  return NextResponse.json({ ok: true, message: NEWSLETTER_NEUTRAL_MESSAGE });
}
