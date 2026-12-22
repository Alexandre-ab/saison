import { NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { alertSelect, createAlertSchema, MAX_ALERTS_PER_USER } from "@/lib/alerts";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getUserAlerts } from "@/lib/deals-queries";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

function unauthorized() {
  return NextResponse.json({ error: "Connecte-toi pour gérer tes alertes." }, { status: 401 });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    return NextResponse.json(
      { alerts: await getUserAlerts(user.id) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Impossible de charger tes alertes." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const limited = await enforceRateLimit("RL_WRITE", getClientRateLimitKey(request, "alert", user.id));
  if (limited) return limited;

  const parsed = createAlertSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  try {
    const prisma = await getPrisma();
    if ((await prisma.alert.count({ where: { userId: user.id } })) >= MAX_ALERTS_PER_USER) {
      return NextResponse.json(
        { error: `Tu as déjà ${MAX_ALERTS_PER_USER} alertes. Supprimes-en une pour en créer une nouvelle.` },
        { status: 400 }
      );
    }
    const alert = await prisma.alert.create({
      data: { ...parsed.data, userId: user.id },
      select: alertSelect,
    });
    return NextResponse.json({ alert }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Impossible de créer l'alerte." }, { status: 500 });
  }
}
