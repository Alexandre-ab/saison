import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getUserSizes } from "@/lib/deals-queries";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";
import { userSizesSchema } from "@/lib/user-sizes";

const bodySchema = z.object({ sizes: userSizesSchema }, { message: "Requête invalide." });

function unauthorized() {
  return NextResponse.json({ error: "Connecte-toi pour gérer tes tailles." }, { status: 401 });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    return NextResponse.json(
      { sizes: await getUserSizes(user.id) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Impossible de charger tes tailles." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const limited = await enforceRateLimit("RL_WRITE", getClientRateLimitKey(request, "sizes", user.id));
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  const { sizes } = parsed.data;
  try {
    const prisma = await getPrisma();
    await prisma.user.update({
      where: { id: user.id },
      data: { sizes: JSON.stringify(sizes) },
      select: { id: true },
    });
    return NextResponse.json({ sizes });
  } catch {
    return NextResponse.json({ error: "Impossible d'enregistrer tes tailles." }, { status: 500 });
  }
}
