import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { AUTH_TOKEN_COOLDOWN_MS, sendAuthLink } from "@/lib/auth-tokens";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";
import { getSiteBaseUrl } from "@/lib/seo";

const SEND_ERROR = "L'e-mail n'a pas pu être envoyé. Réessaie dans quelques minutes.";

function unauthorized() {
  return NextResponse.json({ error: "Connecte-toi pour confirmer ton adresse." }, { status: 401 });
}

export async function POST(request: Request) {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) return unauthorized();

  const limited = await enforceRateLimit(
    "RL_AUTH",
    getClientRateLimitKey(request, "resend-verification", sessionUser.id)
  );
  if (limited) return limited;

  try {
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, email: true, emailVerifiedAt: true },
    });
    if (!user) return unauthorized();
    if (user.emailVerifiedAt) {
      return NextResponse.json({ ok: true, message: "Ton adresse est déjà vérifiée." });
    }

    const result = await sendAuthLink(prisma, user, "verify_email", await getSiteBaseUrl());
    if ("throttled" in result) {
      return NextResponse.json(
        { error: "Attends 2 minutes avant de demander un nouveau lien." },
        { status: 429, headers: { "Retry-After": String(AUTH_TOKEN_COOLDOWN_MS / 1000) } }
      );
    }
    if (!result.ok) return NextResponse.json({ error: SEND_ERROR }, { status: 502 });
    return NextResponse.json({
      ok: true,
      message: result.skipped
        ? "L'envoi d'e-mails n'est pas encore activé sur Saison."
        : "Lien envoyé. Il est valable 1 heure.",
    });
  } catch {
    return NextResponse.json({ error: SEND_ERROR }, { status: 500 });
  }
}
