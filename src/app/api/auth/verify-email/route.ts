import { NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { consumeAuthToken, INVALID_TOKEN_MESSAGE, verifyEmailSchema } from "@/lib/auth-tokens";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = await enforceRateLimit("RL_AUTH", getClientRateLimitKey(request, "verify-email"));
  if (limited) return limited;

  const parsed = verifyEmailSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  try {
    const now = new Date();
    const prisma = await getPrisma();
    const token = await consumeAuthToken(prisma, parsed.data.token, "verify_email", now);
    if (!token.ok) return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });

    await prisma.user.update({
      where: { id: token.userId },
      data: { emailVerifiedAt: now },
      select: { id: true },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Impossible de confirmer ton adresse pour le moment." },
      { status: 500 }
    );
  }
}
