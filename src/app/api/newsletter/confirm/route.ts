import { NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { INVALID_TOKEN_MESSAGE } from "@/lib/auth-tokens";
import { confirmSubscription, newsletterTokenSchema } from "@/lib/newsletter";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = await enforceRateLimit("RL_AUTH", getClientRateLimitKey(request, "newsletter-confirm"));
  if (limited) return limited;

  const parsed = newsletterTokenSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  try {
    const confirmed = await confirmSubscription(await getPrisma(), parsed.data.token);
    return confirmed
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: "Impossible de confirmer ton inscription pour le moment." },
      { status: 500 }
    );
  }
}
