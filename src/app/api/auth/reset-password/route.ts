import { NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { consumeAuthToken, INVALID_TOKEN_MESSAGE, resetPasswordSchema } from "@/lib/auth-tokens";
import { hashPassword } from "@/lib/password";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = await enforceRateLimit("RL_AUTH", getClientRateLimitKey(request, "reset-password"));
  if (limited) return limited;

  const parsed = resetPasswordSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  try {
    const now = new Date();
    const prisma = await getPrisma();
    const token = await consumeAuthToken(prisma, parsed.data.token, "reset_password", now);
    if (!token.ok) return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });

    // Nouvelle version de session : toutes les sessions déjà ouvertes sont déconnectées
    const where = { id: token.userId };
    await prisma.user.update({
      where,
      data: {
        passwordHash: hashPassword(parsed.data.password),
        sessionVersion: { increment: 1 },
      },
      select: { id: true },
    });
    // Le lien reçu prouve aussi que l'adresse appartient au membre
    await prisma.user.updateMany({
      where: { ...where, emailVerifiedAt: null },
      data: { emailVerifiedAt: now },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Impossible de changer ton mot de passe pour le moment. Demande un nouveau lien." },
      { status: 500 }
    );
  }
}
