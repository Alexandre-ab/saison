import { Prisma } from "@prisma/client";
import { after, NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { REGISTER_NEUTRAL_MESSAGE, registerSchema } from "@/lib/auth-schemas";
import { sendAuthLink } from "@/lib/auth-tokens";
import { hashPassword } from "@/lib/password";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientIp, getClientRateLimitKey } from "@/lib/rate-limit";
import { getSiteBaseUrl } from "@/lib/seo";
import { TURNSTILE_ERROR, verifyTurnstileToken } from "@/lib/turnstile";

export async function POST(request: Request) {
  const limited = await enforceRateLimit("RL_AUTH", getClientRateLimitKey(request, "register"));
  if (limited) return limited;

  const parsed = registerSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  const { name, email, password, turnstileToken } = parsed.data;
  const turnstile = await verifyTurnstileToken(turnstileToken, getClientIp(request));
  if (!turnstile.ok) {
    return NextResponse.json({ error: TURNSTILE_ERROR }, { status: 400 });
  }

  // E-mail déjà pris : même hachage, même requête et même réponse que pour une création,
  // pour que ni le message ni sa durée ne révèlent l'existence du compte.
  const [prisma, baseUrl] = await Promise.all([getPrisma(), getSiteBaseUrl()]);
  try {
    const user = await prisma.user.create({
      data: { name, email, passwordHash: hashPassword(password) },
      select: { id: true, name: true, email: true },
    });
    // Après la réponse : un envoi lent ou en échec ne change ni le message ni sa durée
    after(() => sendAuthLink(prisma, user, "verify_email", baseUrl));
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) {
      return NextResponse.json(
        { error: "Impossible de créer le compte pour le moment." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ ok: true, message: REGISTER_NEUTRAL_MESSAGE });
}
