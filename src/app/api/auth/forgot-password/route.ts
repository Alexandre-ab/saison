import { after, NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { FORGOT_PASSWORD_NEUTRAL_MESSAGE } from "@/lib/auth-schemas";
import { forgotPasswordSchema, sendAuthLink } from "@/lib/auth-tokens";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientIp, getClientRateLimitKey } from "@/lib/rate-limit";
import { getSiteBaseUrl } from "@/lib/seo";
import { TURNSTILE_ERROR, verifyTurnstileToken } from "@/lib/turnstile";

export async function POST(request: Request) {
  const ipLimited = await enforceRateLimit("RL_AUTH", getClientRateLimitKey(request, "forgot-password"));
  if (ipLimited) return ipLimited;

  const parsed = forgotPasswordSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  const { email, turnstileToken } = parsed.data;
  const turnstile = await verifyTurnstileToken(turnstileToken, getClientIp(request));
  if (!turnstile.ok) {
    return NextResponse.json({ error: TURNSTILE_ERROR }, { status: 400 });
  }

  const emailLimited = await enforceRateLimit("RL_AUTH", `forgot-password:email:${email}`);
  if (emailLimited) return emailLimited;

  const [prisma, baseUrl] = await Promise.all([getPrisma(), getSiteBaseUrl()]);
  // Tout se passe après la réponse : ni son contenu ni sa durée ne révèlent l'existence du compte
  after(async () => {
    try {
      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, name: true, email: true },
      });
      if (user) await sendAuthLink(prisma, user, "reset_password", baseUrl);
    } catch (err) {
      console.error(`[forgot-password] ${err instanceof Error ? err.name : "erreur inconnue"}`);
    }
  });

  return NextResponse.json({ ok: true, message: FORGOT_PASSWORD_NEUTRAL_MESSAGE });
}
